'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { z } from 'zod';
import { toast } from 'sonner';
import { BuyerHistory } from './BuyerHistory';
import type { Buyer, BuyerHistory as BuyerHistoryType } from '@prisma/client';

// Edit schema (similar to create but all fields optional except id and updatedAt)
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
}).superRefine((data, ctx) => {
  if (data.propertyType === 'Apartment' || data.propertyType === 'Villa') {
    if (!data.bhk) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'BHK is required for Apartment and Villa',
        path: ['bhk'],
      });
    }
  }
  if (data.budgetMin && data.budgetMax && data.budgetMax < data.budgetMin) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Maximum budget must be greater than minimum budget',
      path: ['budgetMax'],
    });
  }
});

type EditBuyerFormData = z.infer<typeof editBuyerSchema>;

type PageProps = {
  buyer: Buyer & {
    history: BuyerHistoryType[];
  };
};

export default function BuyerEditPage({ buyer }: PageProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<EditBuyerFormData>({
    resolver: zodResolver(editBuyerSchema),
    defaultValues: {
      id: buyer.id,
      fullName: buyer.fullName,
      email: buyer.email,
      phone: buyer.phone,
      city: buyer.city,
      propertyType: buyer.propertyType,
      bhk: buyer.bhk,
      purpose: buyer.purpose,
      budgetMin: buyer.budgetMin,
      budgetMax: buyer.budgetMax,
      timeline: buyer.timeline,
      source: buyer.source,
      status: buyer.status,
      notes: buyer.notes || undefined, // Convert null to undefined
      tags: buyer.tags,
      updatedAt: buyer.updatedAt.toISOString(),
    },
  });

  const propertyType = watch('propertyType');
  const showBhk = propertyType === 'Apartment' || propertyType === 'Villa';

  const onSubmit = async (data: EditBuyerFormData) => {
    try {
      setIsSubmitting(true);
      const response = await fetch(`/api/buyers/${buyer.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (response.status === 409) {
        toast.error('Record has been modified. Please refresh and try again.');
        return;
      }

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update buyer');
      }

      toast.success('Buyer updated successfully');
      router.refresh();
    } catch (error) {
      console.error('Error updating buyer:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update buyer');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Edit Buyer: {buyer.fullName}</h1>
        <p className="text-sm text-gray-500">
          Last updated: {format(new Date(buyer.updatedAt), 'PPpp')}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Hidden field for concurrency check */}
        <input type="hidden" {...register('updatedAt')} />
        <input type="hidden" {...register('id')} />

        {/* Basic Information */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full Name *</label>
            <input
              type="text"
              {...register('fullName')}
              className="w-full p-2 border rounded"
            />
            {errors.fullName && (
              <p className="text-red-500 text-sm">{errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              {...register('email')}
              className="w-full p-2 border rounded"
            />
            {errors.email && (
              <p className="text-red-500 text-sm">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phone *</label>
            <input
              type="tel"
              {...register('phone')}
              className="w-full p-2 border rounded"
            />
            {errors.phone && (
              <p className="text-red-500 text-sm">{errors.phone.message}</p>
            )}
          </div>
        </div>

        {/* Property Details */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">City *</label>
            <select {...register('city')} className="w-full p-2 border rounded">
              <option value="">Select City</option>
              <option value="Bangalore">Bangalore</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi">Delhi</option>
              <option value="Pune">Pune</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Chennai">Chennai</option>
              <option value="Kolkata">Kolkata</option>
            </select>
            {errors.city && (
              <p className="text-red-500 text-sm">{errors.city.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Property Type *</label>
            <select {...register('propertyType')} className="w-full p-2 border rounded">
              <option value="">Select Property Type</option>
              <option value="Apartment">Apartment</option>
              <option value="Villa">Villa</option>
              <option value="Plot">Plot</option>
              <option value="Commercial">Commercial</option>
              <option value="Industrial">Industrial</option>
            </select>
            {errors.propertyType && (
              <p className="text-red-500 text-sm">{errors.propertyType.message}</p>
            )}
          </div>

          {showBhk && (
            <div>
              <label className="block text-sm font-medium mb-1">BHK *</label>
              <select {...register('bhk')} className="w-full p-2 border rounded">
                <option value="">Select BHK</option>
                <option value="Studio">Studio</option>
                <option value="One">1 BHK</option>
                <option value="Two">2 BHK</option>
                <option value="Three">3 BHK</option>
                <option value="Four">4 BHK</option>
                <option value="FivePlus">5+ BHK</option>
              </select>
              {errors.bhk && (
                <p className="text-red-500 text-sm">{errors.bhk.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Min Budget *</label>
              <input
                type="number"
                {...register('budgetMin', { valueAsNumber: true })}
                className="w-full p-2 border rounded"
              />
              {errors.budgetMin && (
                <p className="text-red-500 text-sm">{errors.budgetMin.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Max Budget *</label>
              <input
                type="number"
                {...register('budgetMax', { valueAsNumber: true })}
                className="w-full p-2 border rounded"
              />
              {errors.budgetMax && (
                <p className="text-red-500 text-sm">{errors.budgetMax.message}</p>
              )}
            </div>
          </div>
        </div>

        {/* Purpose and Timeline */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Purpose *</label>
            <select {...register('purpose')} className="w-full p-2 border rounded">
              <option value="">Select Purpose</option>
              <option value="Investment">Investment</option>
              <option value="SelfUse">Self Use</option>
              <option value="Rental">Rental</option>
            </select>
            {errors.purpose && (
              <p className="text-red-500 text-sm">{errors.purpose.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Timeline *</label>
            <select {...register('timeline')} className="w-full p-2 border rounded">
              <option value="">Select Timeline</option>
              <option value="Immediate">Immediate</option>
              <option value="ThreeMonths">Within 3 Months</option>
              <option value="SixMonths">Within 6 Months</option>
              <option value="OneYear">Within 1 Year</option>
              <option value="MoreThanYear">More than 1 Year</option>
            </select>
            {errors.timeline && (
              <p className="text-red-500 text-sm">{errors.timeline.message}</p>
            )}
          </div>
        </div>

        {/* Status and Source */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Status *</label>
            <select {...register('status')} className="w-full p-2 border rounded">
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Qualified">Qualified</option>
              <option value="Negotiating">Negotiating</option>
              <option value="Won">Won</option>
              <option value="Lost">Lost</option>
              <option value="OnHold">On Hold</option>
            </select>
            {errors.status && (
              <p className="text-red-500 text-sm">{errors.status.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Source *</label>
            <select {...register('source')} className="w-full p-2 border rounded">
              <option value="">Select Source</option>
              <option value="Website">Website</option>
              <option value="Referral">Referral</option>
              <option value="SocialMedia">Social Media</option>
              <option value="DirectCall">Direct Call</option>
              <option value="Property99">Property99</option>
              <option value="Other">Other</option>
            </select>
            {errors.source && (
              <p className="text-red-500 text-sm">{errors.source.message}</p>
            )}
          </div>
        </div>

        {/* Notes and Tags */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea
              {...register('notes')}
              className="w-full p-2 border rounded"
              rows={4}
            />
            {errors.notes && (
              <p className="text-red-500 text-sm">{errors.notes.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Tags</label>
            <Controller
              name="tags"
              control={control}
              render={({ field }) => (
                <div>
                  <input
                    type="text"
                    className="w-full p-2 border rounded"
                    placeholder="Add tags (press Enter to add)"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const input = e.target as HTMLInputElement;
                        const value = input.value.trim();
                        if (value && !field.value?.includes(value)) {
                          field.onChange([...(field.value || []), value]);
                          input.value = '';
                        }
                      }
                    }}
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {field.value?.map((tag, index) => (
                      <span
                        key={index}
                        className="bg-gray-100 px-2 py-1 rounded-full text-sm flex items-center"
                      >
                        {tag}
                        <button
                          type="button"
                          className="ml-2 text-gray-500 hover:text-gray-700"
                          onClick={() => {
                            field.onChange(field.value?.filter((_, i) => i !== index));
                          }}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            />
            {errors.tags && (
              <p className="text-red-500 text-sm">{errors.tags.message}</p>
            )}
          </div>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-blue-500 text-white py-2 px-4 rounded hover:bg-blue-600 disabled:bg-blue-300"
          >
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* History Section */}
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Recent Changes</h2>
        <BuyerHistory history={buyer.history.slice(0, 5)} />
      </div>
    </div>
  );
}
