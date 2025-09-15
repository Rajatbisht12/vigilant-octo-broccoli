'use client';

import { formatDistance } from 'date-fns';
import type { BuyerHistory as BuyerHistoryType } from '@prisma/client';

type Props = {
  history: BuyerHistoryType[];
};

export function BuyerHistory({ history }: Props) {
  return (
    <div className="space-y-4">
      {history.map((entry) => (
        <div key={entry.id} className="border rounded p-4 bg-gray-50">
          <div className="flex justify-between items-start mb-2">
            <div className="text-sm text-gray-500">
              {formatDistance(new Date(entry.changedAt), new Date(), { addSuffix: true })}
            </div>
            <div className="text-sm text-gray-500">
              by {entry.changedById}
            </div>
          </div>
          <div className="space-y-2">
            {Object.entries(entry.diff as Record<string, { old: any; new: any }>).map(([field, change]) => (
              <div key={field} className="text-sm">
                <span className="font-medium">{formatFieldName(field)}:</span>{' '}
                <span className="text-red-500">{formatValue(change.old)}</span>{' '}
                → <span className="text-green-500">{formatValue(change.new)}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
      {history.length === 0 && (
        <div className="text-gray-500 text-sm">No recent changes</div>
      )}
    </div>
  );
}

function formatFieldName(field: string): string {
  return field
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

function formatValue(value: any): string {
  if (value === null || value === undefined) return '—';
  if (Array.isArray(value)) return value.join(', ') || '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return value.toLocaleString('en-IN');
  return String(value) || '—';
}
