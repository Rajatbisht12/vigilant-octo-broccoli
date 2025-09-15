import { Suspense } from 'react';
import Link from 'next/link';
import { PrismaClient } from '@prisma/client';
import BuyersList from './BuyersList'
import { SearchInput } from './SearchInput';

const prisma = new PrismaClient();

// Type for the search params
type SearchParams = {
  page?: string;
  city?: string;
  propertyType?: string;
  status?: string;
  timeline?: string;
  search?: string;
};

// Reusable function to parse search params
const parseSearchParams = (searchParams: SearchParams) => {
  const page = Number(searchParams.page) || 1;
  const city = searchParams.city;
  const propertyType = searchParams.propertyType;
  const status = searchParams.status;
  const timeline = searchParams.timeline;
  const search = searchParams.search;

  return {
    page,
    city,
    propertyType,
    status,
    timeline,
    search,
  };
};

// Server-side data fetching
async function getBuyers(searchParams: SearchParams) {
  const { page, city, propertyType, status, timeline, search } = parseSearchParams(searchParams);
  const itemsPerPage = 10;

  // Build where clause based on filters
  const where: any = {
    AND: [] as any[],
  };

  if (city) {
    where.AND.push({ city });
  }
  if (propertyType) {
    where.AND.push({ propertyType });
  }
  if (status) {
    where.AND.push({ status });
  }
  if (timeline) {
    where.AND.push({ timeline });
  }
  if (search) {
    where.AND.push({
      OR: [
        { fullName: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  // If no filters are applied, remove the AND clause
  if (where.AND.length === 0) {
    delete where.AND;
  }

  // Get total count for pagination
  const total = await prisma.buyer.count({ where });

  // Get paginated results
  const buyers = await prisma.buyer.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    skip: (page - 1) * itemsPerPage,
    take: itemsPerPage,
    select: {
      id: true,
      fullName: true,
      phone: true,
      city: true,
      propertyType: true,
      budgetMin: true,
      budgetMax: true,
      timeline: true,
      status: true,
      updatedAt: true,
    },
  });

  return {
    buyers: buyers.map(buyer => ({
      ...buyer,
      updatedAt: buyer.updatedAt.toISOString()
    })),
    pagination: {
      total,
      pages: Math.ceil(total / itemsPerPage),
      current: page,
    },
  };
}

export default async function BuyersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const data = await getBuyers(searchParams);
  const { city, propertyType, status, timeline } = parseSearchParams(searchParams);

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Buyer Leads</h1>
        <Link
          href="/buyers/new"
          className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
        >
          Add New Lead
        </Link>
      </div>

      <div className="mb-6 space-y-4">
        <div className="flex gap-4">
          <SearchInput defaultValue={searchParams.search} />
          
          <select
            className="border rounded p-2"
            defaultValue={city}
            onChange={(e) => {
              const url = new URL(window.location.href);
              if (e.target.value) {
                url.searchParams.set('city', e.target.value);
              } else {
                url.searchParams.delete('city');
              }
              url.searchParams.delete('page');
              window.location.href = url.toString();
            }}
          >
            <option value="">All Cities</option>
            <option value="Bangalore">Bangalore</option>
            <option value="Mumbai">Mumbai</option>
            <option value="Delhi">Delhi</option>
            <option value="Pune">Pune</option>
            <option value="Hyderabad">Hyderabad</option>
            <option value="Chennai">Chennai</option>
            <option value="Kolkata">Kolkata</option>
          </select>

          <select
            className="border rounded p-2"
            defaultValue={propertyType}
            onChange={(e) => {
              const url = new URL(window.location.href);
              if (e.target.value) {
                url.searchParams.set('propertyType', e.target.value);
              } else {
                url.searchParams.delete('propertyType');
              }
              url.searchParams.delete('page');
              window.location.href = url.toString();
            }}
          >
            <option value="">All Property Types</option>
            <option value="Apartment">Apartment</option>
            <option value="Villa">Villa</option>
            <option value="Plot">Plot</option>
            <option value="Commercial">Commercial</option>
            <option value="Industrial">Industrial</option>
          </select>

          <select
            className="border rounded p-2"
            defaultValue={timeline}
            onChange={(e) => {
              const url = new URL(window.location.href);
              if (e.target.value) {
                url.searchParams.set('timeline', e.target.value);
              } else {
                url.searchParams.delete('timeline');
              }
              url.searchParams.delete('page');
              window.location.href = url.toString();
            }}
          >
            <option value="">All Timelines</option>
            <option value="Immediate">Immediate</option>
            <option value="ThreeMonths">Within 3 Months</option>
            <option value="SixMonths">Within 6 Months</option>
            <option value="OneYear">Within 1 Year</option>
            <option value="MoreThanYear">More than 1 Year</option>
          </select>

          <select
            className="border rounded p-2"
            defaultValue={status}
            onChange={(e) => {
              const url = new URL(window.location.href);
              if (e.target.value) {
                url.searchParams.set('status', e.target.value);
              } else {
                url.searchParams.delete('status');
              }
              url.searchParams.delete('page');
              window.location.href = url.toString();
            }}
          >
            <option value="">All Status</option>
            <option value="New">New</option>
            <option value="Contacted">Contacted</option>
            <option value="Qualified">Qualified</option>
            <option value="Negotiating">Negotiating</option>
            <option value="Won">Won</option>
            <option value="Lost">Lost</option>
            <option value="OnHold">On Hold</option>
          </select>
        </div>
      </div>

      <Suspense fallback={<div>Loading...</div>}>
        <BuyersList data={data} />
      </Suspense>
    </div>
  );
}
