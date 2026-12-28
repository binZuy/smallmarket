import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { vnDateKey, addDaysKey, vnDayStart, vnDayEnd, ledgerDate } from '@/lib/time';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'this_month';
    const customFrom = searchParams.get('from');
    const customTo = searchParams.get('to');

    const today = vnDateKey();
    const monthStartKey = `${today.slice(0, 7)}-01`;
    let fromKey = monthStartKey;
    let toKey = today;

    switch (period) {
      case 'today':
        fromKey = today;
        break;
      case 'yesterday':
        fromKey = toKey = addDaysKey(today, -1);
        break;
      case '7days':
        fromKey = addDaysKey(today, -6);
        break;
      case '30days':
        fromKey = addDaysKey(today, -29);
        break;
      case 'last_month':
        toKey = addDaysKey(monthStartKey, -1);
        fromKey = `${toKey.slice(0, 7)}-01`;
        break;
      case 'custom':
        fromKey = customFrom || monthStartKey;
        toKey = customTo || today;
        break;
      case 'all':
        fromKey = '2020-01-01';
        break;
    }

    const startDate = vnDayStart(fromKey);
    const endDate = vnDayEnd(toKey);

    // 1. Fetch Orders within date range
    const orders = await prisma.order.findMany({
      where: {
        createdAt: {
          gte: startDate,
          lte: endDate,
        },
      },
      include: {
        items: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    // 2. Fetch Operating Expenses from Sổ Quỹ (transactions) within same date range
    const allExpenses = await prisma.transaction.findMany({
      where: {
        type: 'EXPENSE',
        date: {
          gte: ledgerDate(fromKey),
          lt: ledgerDate(addDaysKey(toKey, 1)),
        },
      },
    });
    // Tiền nhập hàng đã nằm trong giá vốn khi bán, không trừ thêm lần nữa như chi phí.
    const expenseTx = allExpenses.filter(
      (tx) => !/^(Nhập hàng|Thanh toán tiền hàng) \[/.test(tx.notes || '')
    );

    let totalOrders = orders.length;
    let totalRevenue = 0;
    let totalCost = 0;
    let totalGrossProfit = 0;
    let totalBeforeVat = 0;
    let totalOutputVat = 0;
    let totalInputVat = 0;
    let totalRealProfit = 0;

    const dailyMap: Record<
      string,
      {
        date: string;
        ordersCount: number;
        revenue: number;
        cost: number;
        grossProfit: number;
        expenses: number;
        netProfit: number;
      }
    > = {};

    const productMap: Record<
      string,
      {
        productId: string | null;
        productName: string;
        totalQuantitySold: number;
        totalRevenue: number;
        totalCost: number;
        totalProfit: number;
        lastSoldAt: Date | null;
      }
    > = {};

    for (const order of orders) {
      totalRevenue += order.totalSellingPrice;
      totalCost += order.totalCostPrice;
      totalGrossProfit += order.profit;
      totalBeforeVat += order.totalBeforeVat > 0 ? order.totalBeforeVat : order.totalSellingPrice;
      totalOutputVat += order.totalOutputVat || 0;
      totalInputVat += order.totalInputVat || 0;
      totalRealProfit += order.realProfit !== 0 ? order.realProfit : order.profit;

      const dayKey = vnDateKey(order.createdAt);
      if (!dailyMap[dayKey]) {
        dailyMap[dayKey] = {
          date: dayKey,
          ordersCount: 0,
          revenue: 0,
          cost: 0,
          grossProfit: 0,
          expenses: 0,
          netProfit: 0,
        };
      }
      dailyMap[dayKey].ordersCount += 1;
      dailyMap[dayKey].revenue += order.totalSellingPrice;
      dailyMap[dayKey].cost += order.totalCostPrice;
      dailyMap[dayKey].grossProfit += order.profit;

      for (const item of order.items) {
        const key = item.productId || item.productName;
        if (!productMap[key]) {
          productMap[key] = {
            productId: item.productId,
            productName: item.productName,
            totalQuantitySold: 0,
            totalRevenue: 0,
            totalCost: 0,
            totalProfit: 0,
            lastSoldAt: order.createdAt,
          };
        }

        const itemRevenue = item.sellingPrice * item.quantity;
        const itemCost = item.costPrice * item.quantity;

        productMap[key].totalQuantitySold += item.quantity;
        productMap[key].totalRevenue += itemRevenue;
        productMap[key].totalCost += itemCost;
        productMap[key].totalProfit += itemRevenue - itemCost;
        if (!productMap[key].lastSoldAt || order.createdAt > productMap[key].lastSoldAt!) {
          productMap[key].lastSoldAt = order.createdAt;
        }
      }
    }

    // Process operating expenses
    let totalExpenses = 0;
    for (const tx of expenseTx) {
      totalExpenses += tx.amount;
      const dayKey = tx.date.toISOString().slice(0, 10);
      if (!dailyMap[dayKey]) {
        dailyMap[dayKey] = {
          date: dayKey,
          ordersCount: 0,
          revenue: 0,
          cost: 0,
          grossProfit: 0,
          expenses: 0,
          netProfit: 0,
        };
      }
      dailyMap[dayKey].expenses += tx.amount;
    }

    // Calculate net profits per day
    const dailyBreakdown = Object.values(dailyMap)
      .map((d) => ({
        ...d,
        netProfit: d.grossProfit - d.expenses,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalNetProfit = totalGrossProfit - totalExpenses;
    const grossMarginPercent = totalRevenue > 0 ? (totalGrossProfit / totalRevenue) * 100 : 0;
    const netMarginPercent = totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;
    const netVatPayable = totalOutputVat - totalInputVat;

    const productStats = Object.values(productMap).sort(
      (a, b) => b.totalProfit - a.totalProfit
    );

    return NextResponse.json({
      filter: {
        period,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      },
      summary: {
        totalOrders,
        totalRevenue,
        totalCost,
        totalGrossProfit,
        grossMarginPercent: Number(grossMarginPercent.toFixed(1)),
        totalExpenses,
        totalNetProfit,
        netMarginPercent: Number(netMarginPercent.toFixed(1)),
        totalBeforeVat,
        totalOutputVat,
        totalInputVat,
        netVatPayable,
        totalRealProfit,
      },
      dailyBreakdown,
      productStats,
    });
  } catch (error: any) {
    console.error('Error calculating stats:', error);
    return NextResponse.json(
      { error: 'Failed to calculate stats', message: error.message },
      { status: 500 }
    );
  }
}
