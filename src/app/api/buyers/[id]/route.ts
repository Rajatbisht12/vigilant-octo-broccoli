import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

// Schema for validating request body (same as client-side)
const editBuyerSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().min(2).max(80).optional(),
  email: z.string().email().optional().nullable(),
  phone: z.string().regex(/^\d{10,15}$/, 'Phone must be between 10 and 15 digits').optional(),
  city: z.enum(['Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata']).optional(),
  propertyType: z.enum(['Apartment', 'Villa', 'Plot', 'Commercial', 'Industrial']).optional(),
  bhk: z.enum(['Studio', 'One', 'Two', 'Three', 'Four', 'FivePlus']).optional()
    .nullable(),
  purpose: z.enum(['Investment', 'SelfUse', 'Rental']).optional(),
  budgetMin: z.number().int().positive().optional(),
  budgetMax: z.number().int().positive().optional(),
  timeline: z.enum(['Immediate', 'ThreeMonths', 'SixMonths', 'OneYear', 'MoreThanYear']).optional(),
  source: z.enum(['Website', 'Referral', 'SocialMedia', 'DirectCall', 'Property99', 'Other']).optional(),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Negotiating', 'Won', 'Lost', 'OnHold']).optional(),
  notes: z.string().max(1000).optional(),
  tags: z.array(z.string()).optional(),
  updatedAt: z.string(), // For concurrency check
});

// TODO: Replace with actual auth
const getCurrentUser = async () => {
  return {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'demo@example.com'
  };
};

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const json = await request.json();
    const validatedData = editBuyerSchema.parse(json);

    // Get current user
    const currentUser = await getCurrentUser();

    // Get the current state of the buyer
    const currentBuyer = await prisma.buyer.findUnique({
      where: { id: params.id },
    });

    if (!currentBuyer) {
      return NextResponse.json({ message: 'Buyer not found' }, { status: 404 });
    }

    // Check for concurrent modifications
    if (currentBuyer.updatedAt.toISOString() !== validatedData.updatedAt) {
      return NextResponse.json(
        { message: 'Record has been modified. Please refresh and try again.' },
        { status: 409 }
      );
    }

    // Create a diff of changes
    const diff: Record<string, { old: any; new: any }> = {};
    Object.keys(validatedData).forEach((key) => {
      if (key !== 'id' && key !== 'updatedAt' && validatedData[key as keyof typeof validatedData] !== undefined) {
        const oldValue = currentBuyer[key as keyof typeof currentBuyer];
        const newValue = validatedData[key as keyof typeof validatedData];
        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          diff[key] = { old: oldValue, new: newValue };
        }
      }
    });

    // Only proceed if there are actual changes
    if (Object.keys(diff).length === 0) {
      return NextResponse.json({ message: 'No changes detected' });
    }

    // Start a transaction to update both buyer and history
    const result = await prisma.$transaction(async (tx) => {
      // Update the buyer
      const updatedBuyer = await tx.buyer.update({
        where: { id: params.id },
        data: {
          ...Object.fromEntries(
            Object.entries(validatedData).filter(([key]) => key !== 'id' && key !== 'updatedAt')
          ),
        },
      });

      // Create history entry
      await tx.buyerHistory.create({
        data: {
          buyerId: params.id,
          changedById: currentUser.id,
          diff,
        },
      });

      return updatedBuyer;
    });

    return NextResponse.json({
      message: 'Buyer updated successfully',
      data: result,
    });

  } catch (error) {
    console.error('Error updating buyer:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json({
        message: 'Validation error',
        errors: error.issues,
      }, { status: 400 });
    }

    return NextResponse.json({
      message: 'Internal server error',
    }, { status: 500 });
  }
}
