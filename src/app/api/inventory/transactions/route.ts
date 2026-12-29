import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { vnDayStart, vnDayEnd } from '@/lib/time';
import { getRequestRole } from '@/lib/auth';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const isAdmin = (await getRequestRole(request)) === 'admin';
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || '';
    const q = searchParams.get('q') || '';
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const limit = Math.min(200, Number(searchParams.get('limit')) || 100);

    const where: any = {};

    if (type && type !== 'ALL') {
      where.type = type;
    }

    if (q) {
      where.OR = [
        { productName: { contains: q, mode: 'insensitive' } },
        { referenceCode: { contains: q, mode: 'insensitive' } },
        { supplier: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = vnDayStart(from.slice(0, 10));
      if (to) {
        where.createdAt.lte = vnDayEnd(to.slice(0, 10));
      }
    }

    const transactions = await prisma.inventoryTransaction.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      include: {
        product: {
          select: {
            unit: true,
            stockQuantity: true,
          },
        },
      },
    });

    if (!isAdmin) {
      return NextResponse.json(
        transactions.map(({ unitPrice: _u, totalAmount: _t, supplier: _s, ...rest }) => rest)
      );
    }

    return NextResponse.json(transactions);
  } catch (error: any) {
    console.error('Error fetching inventory transactions:', error);
    return NextResponse.json(
      { error: 'Failed to fetch inventory transactions', message: error.message },
      { status: 500 }
    );
  }
}

