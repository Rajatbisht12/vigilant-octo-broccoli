import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { stringify } from 'csv-stringify/sync';
import { headers } from 'next/headers';

const prisma = new PrismaClient();

type SearchParams = {
  city?: string;
  propertyType?: string;
  status?: string;
  timeline?: string;
  search?: string;
};

// Helper to build where clause (same as list view)
function buildWhereClause(searchParams: SearchParams) {
  const { city, propertyType, status, timeline, search } = searchParams;
  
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

  return where;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const filters: SearchParams = {
      city: searchParams.get('city') || undefined,
      propertyType: searchParams.get('propertyType') || undefined,
      status: searchParams.get('status') || undefined,
      timeline: searchParams.get('timeline') || undefined,
      search: searchParams.get('search') || undefined,
    };

    // Fetch buyers with filters
    const buyers = await prisma.buyer.findMany({
      where: buildWhereClause(filters),
      orderBy: { updatedAt: 'desc' },
      select: {
        fullName: true,
        email: true,
        phone: true,
        city: true,
        propertyType: true,
        bhk: true,
        purpose: true,
        budgetMin: true,
        budgetMax: true,
        timeline: true,
        source: true,
        notes: true,
        tags: true,
        status: true,
        updatedAt: true,
      },
    });

    // Transform data for CSV
    const rows = buyers.map(buyer => ({
      fullName: buyer.fullName,
      email: buyer.email || '',
      phone: buyer.phone,
      city: buyer.city,
      propertyType: buyer.propertyType,
      bhk: buyer.bhk || '',
      purpose: buyer.purpose,
      budgetMin: buyer.budgetMin.toLocaleString('en-IN'),
      budgetMax: buyer.budgetMax.toLocaleString('en-IN'),
      timeline: buyer.timeline,
      source: buyer.source,
      notes: buyer.notes || '',
      tags: buyer.tags.join(', '),
      status: buyer.status,
      updatedAt: buyer.updatedAt.toISOString(),
    }));

    // Generate CSV
    const csv = stringify(rows, {
      header: true,
      columns: {
        fullName: 'Full Name',
        email: 'Email',
        phone: 'Phone',
        city: 'City',
        propertyType: 'Property Type',
        bhk: 'BHK',
        purpose: 'Purpose',
        budgetMin: 'Min Budget',
        budgetMax: 'Max Budget',
        timeline: 'Timeline',
        source: 'Source',
        notes: 'Notes',
        tags: 'Tags',
        status: 'Status',
        updatedAt: 'Last Updated',
      },
    });

    // Set response headers
    const headersList = headers();
    const fileName = `buyers-export-${new Date().toISOString().split('T')[0]}.csv`;

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });

  } catch (error) {
    console.error('Error exporting CSV:', error);
    return NextResponse.json({
      message: 'Internal server error',
    }, { status: 500 });
  }
}
