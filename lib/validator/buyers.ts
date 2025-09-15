import { z } from 'zod';
import { PropertyType } from '@prisma/client';

export const createBuyerSchema = z.object({
    fullName: z.string().min(2).max(80),
    phone: z.string().regex(/^\d+$/).min(10).max(15),
    email: z.string().email().optional().nullable(),
    budgetMin: z.number().nonnegative(),
    budgetMax: z.number().nonnegative(),
    propertyType: z.nativeEnum(PropertyType),
    bhk: z.number().optional().nullable()
}).refine(
    (data) => data.budgetMax >= data.budgetMin,
    { message: "Maximum budget must be greater than or equal to minimum budget" }
).refine(
    (data) => {
        if (data.propertyType === 'Apartment' || data.propertyType === 'Villa') {
            return data.bhk != null;
        }
        return true;
    },
    { message: "BHK is required for Apartment and Villa property types" }
);