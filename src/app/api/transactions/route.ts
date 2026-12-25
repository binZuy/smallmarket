import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { ledgerDate, addDaysKey } from '@/lib/time';

const prisma = new PrismaClient();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dateStr = searchParams.get('date');
  const monthStr = searchParams.get('month'); // format: yyyy-MM
  
  let dateFilter = {};
  
  if (dateStr) {
    const startDate = ledgerDate(dateStr);
    const endDate = ledgerDate(addDaysKey(dateStr, 1));
    
    dateFilter = {
      date: {
        gte: startDate,
        lt: endDate,
      }
    };
  } else if (monthStr) {
    const [year, month] = monthStr.split('-');
    const startDate = new Date(Date.UTC(parseInt(year), parseInt(month) - 1, 1));
    const endDate = new Date(Date.UTC(parseInt(year), parseInt(month), 1));
    
    dateFilter = {
      date: {
        gte: startDate,
        lt: endDate,
      }
    };
  }

  try {
    const transactions = await prisma.transaction.findMany({
      where: dateFilter,
      orderBy: {
        date: 'desc'
      }
    });
    return NextResponse.json(transactions);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const transaction = await prisma.transaction.create({
      data: {
        date: new Date(body.date),
        type: body.type,
        category: body.category,
        amount: Number(body.amount),
        quantity: body.quantity ? Number(body.quantity) : null,
        notes: body.notes,
      }
    });
    return NextResponse.json(transaction);
  } catch (error) {
    console.error('Error creating transaction:', error);
    return NextResponse.json({ error: 'Failed to create transaction' }, { status: 500 });
  }
}
