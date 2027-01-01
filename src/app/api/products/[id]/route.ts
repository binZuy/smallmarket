import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { normalizeVatRate } from '@/lib/minvoice/tax';
import { getRequestRole } from '@/lib/auth';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if ((await getRequestRole(request)) !== 'admin') {
      return NextResponse.json({ error: 'Chỉ tài khoản admin được sửa sản phẩm' }, { status: 403 });
    }
    const { id } = await params;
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
      isAvailable,
      stockQuantity,
      minStockLevel,
      category,
    } = body;

    if ([costPrice, sellingPrice, stockQuantity, minStockLevel].some((v) => Number(v) < 0)) {
      return NextResponse.json({ error: 'Giá và số lượng không được âm' }, { status: 400 });
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Sản phẩm không tồn tại' }, { status: 404 });
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(sku !== undefined && { sku: typeof sku === 'string' && sku.trim() ? sku.trim() : null }),
        ...(costPrice !== undefined && { costPrice: Number(costPrice) }),
        ...(sellingPrice !== undefined && { sellingPrice: Number(sellingPrice) }),
        ...(unit !== undefined && { unit }),
        ...(vatRate !== undefined && { vatRate: normalizeVatRate(vatRate) }),
        ...(hasInputInvoice !== undefined && { hasInputInvoice: Boolean(hasInputInvoice) }),
        ...(costIncludesVat !== undefined && { costIncludesVat: Boolean(costIncludesVat) }),
        ...(isAvailable !== undefined && { isAvailable }),
        ...(stockQuantity !== undefined && { stockQuantity: Number(stockQuantity) }),
        ...(minStockLevel !== undefined && { minStockLevel: Number(minStockLevel) }),
        ...(category !== undefined && { category }),
      },
    });

    // If stock quantity was explicitly adjusted manually, log an ADJUSTMENT
    if (stockQuantity !== undefined && Number(stockQuantity) !== existing.stockQuantity) {
      const diff = Number(stockQuantity) - existing.stockQuantity;
      await prisma.inventoryTransaction.create({
        data: {
          type: 'ADJUSTMENT',
          productId: id,
          productName: updatedProduct.name,
          quantity: Math.abs(diff),
          unitPrice: updatedProduct.costPrice,
          totalAmount: Math.abs(diff) * updatedProduct.costPrice,
          referenceCode: `DC-${Date.now().toString().slice(-4)}`,
          notes: `Điều chỉnh tồn kho từ ${existing.stockQuantity} thành ${stockQuantity} (${diff > 0 ? '+' : ''}${diff})`,
        },
      });
    }

    return NextResponse.json(updatedProduct);
  } catch (error: any) {
    console.error('Error updating product:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Mã vạch (SKU) này đã thuộc về một sản phẩm khác' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: 'Failed to update product', message: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if ((await getRequestRole(request)) !== 'admin') {
      return NextResponse.json({ error: 'Chỉ tài khoản admin được xóa sản phẩm' }, { status: 403 });
    }
    const { id } = await params;
    await prisma.product.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting product:', error);
    return NextResponse.json(
      { error: 'Failed to delete product', message: error.message },
      { status: 500 }
    );
  }
}
