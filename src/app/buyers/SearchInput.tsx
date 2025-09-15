'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDebounce } from './useDebounce';

type SearchInputProps = {
  defaultValue?: string;
};

export function SearchInput({ defaultValue = '' }: SearchInputProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(defaultValue);
  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedSearchTerm) {
      params.set('search', debouncedSearchTerm);
    } else {
      params.delete('search');
    }
    params.delete('page'); // Reset to first page on search
    router.push(`/buyers?${params.toString()}`);
  }, [debouncedSearchTerm, router, searchParams]);

  return (
    <input
      type="text"
      placeholder="Search by name, phone, or email..."
      className="w-96 border rounded p-2"
      value={searchTerm}
      onChange={(e) => setSearchTerm(e.target.value)}
    />
  );
}
