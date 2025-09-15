import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { parse as parseCSV } from 'csv-parse/sync';

const prisma = new PrismaClient();

// Row validation schema (based on createBuyerSchema but with string inputs for numbers)
const csvRowSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().optional().nullable(),
  phone: z.string().regex(/^\d{10,15}$/, 'Phone must be between 10 and 15 digits'),
  city: z.enum(['Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata']),
  propertyType: z.enum(['Apartment', 'Villa', 'Plot', 'Commercial', 'Industrial']),
  bhk: z.enum(['Studio', 'One', 'Two', 'Three', 'Four', 'FivePlus']).optional()
    .nullable(),
  purpose: z.enum(['Investment', 'SelfUse', 'Rental']),
  budgetMin: z.string().transform((val, ctx) => {
    const num = parseInt(val.replace(/[,₹]/g, ''), 10);
    if (isNaN(num) || num <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Budget must be a positive number',
      });
      return z.NEVER;
    }
    return num;
  }),
  budgetMax: z.string().transform((val, ctx) => {
    const num = parseInt(val.replace(/[,₹]/g, ''), 10);
    if (isNaN(num) || num <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Budget must be a positive number',
      });
      return z.NEVER;
    }
    return num;
  }),
  timeline: z.enum(['Immediate', 'ThreeMonths', 'SixMonths', 'OneYear', 'MoreThanYear']),
  source: z.enum(['Website', 'Referral', 'SocialMedia', 'DirectCall', 'Property99', 'Other']),
  notes: z.string().max(1000).optional(),
  tags: z.string().transform((val) => val.split(',').map(t => t.trim()).filter(Boolean)),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Negotiating', 'Won', 'Lost', 'OnHold'])
    .default('New'),
}).refine((data) => {
  // Validate BHK requirement for Apartment and Villa
  if (data.propertyType === 'Apartment' || data.propertyType === 'Villa') {
    return data.bhk != null;
  }
  return true;
}, {
  message: 'BHK is required for Apartment and Villa',
  path: ['bhk'],
}).refine((data) => {
  // Validate budget range
  return data.budgetMax >= data.budgetMin;
}, {
  message: 'Maximum budget must be greater than minimum budget',
  path: ['budgetMax'],
});

// TODO: Replace with actual auth
const getCurrentUser = async () => {
  return {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'demo@example.com'
  };
};

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({
        message: 'No file uploaded',
      }, { status: 400 });
    }

    // Read and parse CSV
    const content = await file.text();
    const records = parseCSV(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });

    // Check row limit
    if (records.length > 200) {
      return NextResponse.json({
        message: 'CSV file exceeds maximum limit of 200 rows',
      }, { status: 400 });
    }

    // Validate required headers
    const requiredHeaders = [
      'fullName', 'email', 'phone', 'city', 'propertyType', 'bhk',
      'purpose', 'budgetMin', 'budgetMax', 'timeline', 'source',
      'notes', 'tags', 'status'
    ];

    const missingHeaders = requiredHeaders.filter(
      header => !Object.keys(records[0] || {}).includes(header)
    );

    if (missingHeaders.length > 0) {
      return NextResponse.json({
        message: `Missing required headers: ${missingHeaders.join(', ')}`,
      }, { status: 400 });
    }

    // Get current user for ownership
    const currentUser = await getCurrentUser();

    // Validate each row
    const validRows: z.infer<typeof csvRowSchema>[] = [];
    const errors: { row: number; message: string }[] = [];

    records.forEach((record, index) => {
      try {
        const validRow = csvRowSchema.parse(record);
        validRows.push(validRow);
      } catch (error) {
        if (error instanceof z.ZodError) {
          error.issues.forEach((err) => {
            errors.push({
              row: index + 2, // +2 for 1-based indexing and header row
              message: `${err.path.join('.')}: ${err.message}`,
            });
          });
        }
      }
    });

    // If there are errors, return them without creating any records
    if (errors.length > 0) {
      return NextResponse.json({
        message: 'Validation errors found',
        createdCount: 0,
        errors,
      }, { status: 400 });
    }

    // Insert valid rows in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const createdBuyers = await Promise.all(
        validRows.map(async (row) => {
          const buyer = await tx.buyer.create({
            data: {
              ...row,
              ownerId: currentUser.id,
            },
          });

          // Create history entry for each buyer
          await tx.buyerHistory.create({
            data: {
              buyerId: buyer.id,
              changedById: currentUser.id,
              diff: {
                type: 'created',
                data: row
              },
            },
          });

          return buyer;
        })
      );

      return createdBuyers.length;
    });

    return NextResponse.json({
      message: 'Import completed successfully',
      createdCount: result,
      errors: [],
    });

  } catch (error) {
    console.error('Error processing CSV:', error);
    return NextResponse.json({
      message: 'Internal server error',
      createdCount: 0,
      errors: [{ row: 0, message: 'Server error processing file' }],
    }, { status: 500 });
  }
}
