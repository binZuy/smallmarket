import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizeVatRate } from '@/lib/minvoice/tax';
import { getRequestRole } from '@/lib/auth';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const role = await getRequestRole(request);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('q') || '';

    const products = await prisma.product.findMany({
      where: {
        isAvailable: true,
        ...(search && {
          OR: [
            {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
            {
              sku: {
                contains: search,
                mode: 'insensitive',
              },
            },
          ],
        }),
      },
      orderBy: [
        { category: 'asc' },
        { name: 'asc' },
      ],
    });

    if (role !== 'admin') {
      const sanitized = products.map(({ costPrice: _c, hasInputInvoice: _h, costIncludesVat: _cv, ...rest }) => rest);
      return NextResponse.json(sanitized);
    }

    return NextResponse.json(products);
  } catch (error: any) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products', message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    if ((await getRequestRole(request)) !== 'admin') {
      return NextResponse.json({ error: 'Chỉ tài khoản admin được thêm sản phẩm' }, { status: 403 });
    }
    const body = await request.json();
    const {
      name,
      sku,
      costPrice,
      sellingPrice,
      unit,
      vatRate,
      hasInputInvoice,
      costIncludesVat,
      stockQuantity,
      minStockLevel,
      category,
    } = body;

    if (!name || name.trim() === '') {
      return NextResponse.json(
        { error: 'Tên sản phẩm không được để trống' },
        { status: 400 }
      );
    }

    if ([costPrice, sellingPrice, stockQuantity, minStockLevel].some((v) => Number(v) < 0)) {
      return NextResponse.json({ error: 'Giá và số lượng không được âm' }, { status: 400 });
    }

    const initialStock = Number(stockQuantity) || 0;
    const initialCost = Number(costPrice) || 0;

    const product = await prisma.product.create({
      data: {
        name: name.trim(),
        sku: typeof sku === 'string' && sku.trim() ? sku.trim() : null,
        costPrice: initialCost,
        sellingPrice: Number(sellingPrice) || 0,
        unit: unit || 'cái',
        vatRate: normalizeVatRate(vatRate),
        hasInputInvoice: hasInputInvoice !== undefined ? Boolean(hasInputInvoice) : true,
        costIncludesVat: costIncludesVat !== undefined ? Boolean(costIncludesVat) : true,
        stockQuantity: initialStock,
        minStockLevel: Number(minStockLevel) || 5,
        category: category?.trim() || 'Hàng hoá',
        isAvailable: true,
      },
    });

    // If initial stock was provided, record an initial import
    if (initialStock > 0) {
      await prisma.inventoryTransaction.create({
        data: {
          type: 'IMPORT',
          productId: product.id,
          productName: product.name,
          quantity: initialStock,
          unitPrice: initialCost,
          totalAmount: initialStock * initialCost,
          referenceCode: `PN-INIT-${Date.now().toString().slice(-4)}`,
          notes: 'Khởi tạo tồn kho ban đầu',
        },
      });
    }

    return NextResponse.json(product, { status: 201 });
  } catch (error: any) {
    console.error('Error creating product:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Mã vạch (SKU) này đã được gán cho một sản phẩm khác trong kho' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to create product', message: error.message },
      { status: 500 }
    );
  }
}
