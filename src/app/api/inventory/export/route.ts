import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { vnDateKey } from '@/lib/time';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

class InsufficientStockError extends Error {}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items, type = 'EXPORT', reason = 'EXPORT', notes } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'Phiếu xuất phải có ít nhất 1 sản phẩm' },
        { status: 400 }
      );
    }

    if (items.some((item: any) => !Number.isInteger(Number(item?.quantity)) || Number(item.quantity) < 1)) {
      return NextResponse.json({ error: 'Số lượng xuất phải là số nguyên lớn hơn 0' }, { status: 400 });
    }

    const validTypes = ['EXPORT', 'DAMAGE', 'ADJUSTMENT'];
    const movementType = validTypes.includes(type) ? type : 'EXPORT';

    const dateStr = vnDateKey().replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const prefix =
      movementType === 'DAMAGE'
        ? 'PX-HH'
        : movementType === 'ADJUSTMENT'
        ? 'PKK'
        : reason === 'USAGE'
        ? 'PX-PC'
        : 'PX';
    const referenceCode = `${prefix}-${dateStr}-${randomSuffix}`;

    const result = await prisma.$transaction(async (tx) => {
      const createdTxItems = [];

      for (const item of items) {
        const productId = item.productId;
        const qty = Number(item.quantity);

        const product = await tx.product.findUnique({
          where: { id: productId },
        });

        if (!product) continue;

        // Decrement stock
        // Điều kiện nằm ngay trong lệnh cập nhật để hai người xuất cùng lúc cũng không làm âm kho
        const { count } = await tx.product.updateMany({
          where: { id: productId, stockQuantity: { gte: qty } },
          data: { stockQuantity: { decrement: qty } },
        });
        if (count === 0) {
          throw new InsufficientStockError(
            `"${product.name}" chỉ còn ${product.stockQuantity} ${product.unit}, không thể xuất ${qty}`
          );
        }

        const defaultNote =
          movementType === 'DAMAGE'
            ? 'Xuất hủy / hỏng / hết hạn'
            : reason === 'USAGE'
            ? 'Xuất dùng pha chế quầy nước'
            : 'Xuất kho / bán sỉ';

        const invTx = await tx.inventoryTransaction.create({
          data: {
            type: movementType as any,
            productId,
            productName: product.name,
            quantity: qty,
            unitPrice: product.costPrice,
            totalAmount: qty * product.costPrice,
            referenceCode,
            notes: item.notes || notes || defaultNote,
          },
        });

        createdTxItems.push(invTx);
      }

      return { referenceCode, items: createdTxItems };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error: any) {
    if (error instanceof InsufficientStockError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('Error exporting inventory:', error);
    return NextResponse.json(
      { error: 'Lỗi khi tạo phiếu xuất hàng', message: error.message },
      { status: 500 }
    );
  }
}
