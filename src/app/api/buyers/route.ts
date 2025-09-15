import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import type { Buyer } from '@prisma/client';

const prisma = new PrismaClient();

// Schema for validating the request body
const createBuyerSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().optional().nullable(),
  phone: z.string().regex(/^\d{10,15}$/, 'Phone must be between 10 and 15 digits'),
  city: z.enum(['Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata']),
  propertyType: z.enum(['Apartment', 'Villa', 'Plot', 'Commercial', 'Industrial']),
  bhk: z.enum(['Studio', 'One', 'Two', 'Three', 'Four', 'FivePlus']).optional(),
  purpose: z.enum(['Investment', 'SelfUse', 'Rental']),
  budgetMin: z.number().int().positive(),
  budgetMax: z.number().int().positive(),
  timeline: z.enum(['Immediate', 'ThreeMonths', 'SixMonths', 'OneYear', 'MoreThanYear']),
  source: z.enum(['Website', 'Referral', 'SocialMedia', 'DirectCall', 'Property99', 'Other']),
  notes: z.string().max(1000).optional(),
  tags: z.array(z.string()),
}).refine(
  (data) => {
    // Validate BHK requirement for Apartment and Villa
    if (data.propertyType === 'Apartment' || data.propertyType === 'Villa') {
      return data.bhk != null;
    }
    return true;
  },
  {
    message: 'BHK is required for Apartment and Villa',
    path: ['bhk'], // Path to the field that has the error
  }
).refine(
  (data) => data.budgetMax >= data.budgetMin,
  {
    message: 'Maximum budget must be greater than or equal to minimum budget',
    path: ['budgetMax'],
  }
);

// TODO: Replace with actual auth
const getCurrentUser = async () => {
  return {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'demo@example.com'
  };
};

export async function POST(request: Request) {
  try {
    // 1. Get current user
    const currentUser = await getCurrentUser();
    
    // 2. Parse and validate request body
    const json = await request.json();
    const validatedData = createBuyerSchema.parse(json);

    // 3. Create buyer with owner
    const buyer = await prisma.buyer.create({
      data: {
        ...validatedData,
        ownerId: currentUser.id,
      },
    });

    // 4. Create history record
    await prisma.buyerHistory.create({
      data: {
        buyerId: buyer.id,
        changedById: currentUser.id,
        diff: {
          type: 'created',
          data: validatedData
        },
      },
    });

    // 5. Return success response
    return NextResponse.json({
      message: 'Buyer created successfully',
      data: buyer,
    }, { status: 201 });

  } catch (error) {
    console.error('Error creating buyer:', error);
    
    if (error instanceof z.ZodError) {
      return NextResponse.json({
        message: 'Validation error',
        errors: error.format(),
      }, { status: 400 });
    }

    return NextResponse.json({
      message: 'Internal server error',
    }, { status: 500 });
  }
}
