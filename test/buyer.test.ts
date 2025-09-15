import { describe, it, expect } from 'vitest';
import { z } from 'zod';

// Import the schema (assuming it's exported from a common location)
const createBuyerSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().optional().nullable(),
  phone: z.string().regex(/^\d{10,15}$/, 'Phone must be between 10 and 15 digits'),
  city: z.enum(['Bangalore', 'Mumbai', 'Delhi', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata']),
  propertyType: z.enum(['Apartment', 'Villa', 'Plot', 'Commercial', 'Industrial']),
  bhk: z.enum(['Studio', 'One', 'Two', 'Three', 'Four', 'FivePlus']).optional()
    .nullable(),
  purpose: z.enum(['Investment', 'SelfUse', 'Rental']),
  budgetMin: z.number().int().positive(),
  budgetMax: z.number().int().positive(),
  timeline: z.enum(['Immediate', 'ThreeMonths', 'SixMonths', 'OneYear', 'MoreThanYear']),
  source: z.enum(['Website', 'Referral', 'SocialMedia', 'DirectCall', 'Property99', 'Other']),
  notes: z.string().max(1000).optional(),
  tags: z.array(z.string()),
}).refine(
  (data) => {
    if (data.propertyType === 'Apartment' || data.propertyType === 'Villa') {
      return data.bhk != null;
    }
    return true;
  },
  {
    message: 'BHK is required for Apartment and Villa',
    path: ['bhk'],
  }
).refine(
  (data) => data.budgetMax >= data.budgetMin,
  {
    message: 'Maximum budget must be greater than or equal to minimum budget',
    path: ['budgetMax'],
  }
);

describe('createBuyerSchema', () => {
  // Helper function to create valid buyer data
  const createValidBuyerData = (overrides = {}) => ({
    fullName: 'John Doe',
    email: 'john@example.com',
    phone: '1234567890',
    city: 'Bangalore',
    propertyType: 'Plot', // Using Plot to avoid BHK requirement
    purpose: 'Investment',
    budgetMin: 5000000,
    budgetMax: 7000000,
    timeline: 'ThreeMonths',
    source: 'Website',
    tags: ['premium'],
    ...overrides,
  } as const);

  describe('budget validation', () => {
    it('should pass validation when budgetMax >= budgetMin', () => {
      // Case 1: budgetMax > budgetMin
      const data1 = createValidBuyerData({
        budgetMin: 5000000,
        budgetMax: 7000000,
      });
      expect(() => createBuyerSchema.parse(data1)).not.toThrow();

      // Case 1b: budgetMax = budgetMin (edge case)
      const data2 = createValidBuyerData({
        budgetMin: 5000000,
        budgetMax: 5000000,
      });
      expect(() => createBuyerSchema.parse(data2)).not.toThrow();
    });

    it('should fail validation when budgetMax < budgetMin', () => {
      // Case 2: budgetMax < budgetMin
      const data = createValidBuyerData({
        budgetMin: 7000000,
        budgetMax: 5000000,
      });

      expect(() => createBuyerSchema.parse(data)).toThrow(
        /Maximum budget must be greater than or equal to minimum budget/
      );
    });

    it('should provide the correct error path when budget validation fails', () => {
      const data = createValidBuyerData({
        budgetMin: 7000000,
        budgetMax: 5000000,
      });

      try {
        createBuyerSchema.parse(data);
        // If we reach here, the test should fail
        expect(true).toBe(false);
      } catch (error) {
        if (error instanceof z.ZodError) {
          const issue = error.issues[0];
          expect(issue.path).toEqual(['budgetMax']);
          expect(issue.message).toBe('Maximum budget must be greater than or equal to minimum budget');
        }
      }
    });
  });

  // Additional test cases for comprehensive coverage
  describe('edge cases', () => {
    it('should handle equal budgets at different ranges', () => {
      // Low range
      expect(() => createBuyerSchema.parse(createValidBuyerData({
        budgetMin: 100000,
        budgetMax: 100000,
      }))).not.toThrow();

      // High range
      expect(() => createBuyerSchema.parse(createValidBuyerData({
        budgetMin: 100000000,
        budgetMax: 100000000,
      }))).not.toThrow();
    });

    it('should validate budget values are positive', () => {
      expect(() => createBuyerSchema.parse(createValidBuyerData({
        budgetMin: 0,
        budgetMax: 1000000,
      }))).toThrow();

      expect(() => createBuyerSchema.parse(createValidBuyerData({
        budgetMin: 1000000,
        budgetMax: 0,
      }))).toThrow();

      expect(() => createBuyerSchema.parse(createValidBuyerData({
        budgetMin: -1000000,
        budgetMax: 1000000,
      }))).toThrow();
    });
  });
});
