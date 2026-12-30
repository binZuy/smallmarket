/**
 * Script dọn dữ liệu mẫu (fake orders, fake Sổ Quỹ, fake sản phẩm tiện lợi/pha chế mẫu)
 * NHƯNG GIỮ NGUYÊN:
 *   1. 41 sản phẩm & phiếu nhập thực tế đã đọc từ 4 hóa đơn giấy (Đại lý Vũ Gia & NPP Trang Chiến)
 *   2. 100% dữ liệu Nhân viên (employees) & Lịch phân ca (shift_assignments)
 *
 * Cách chạy:
 *   - Xem trước (Dry-run):  node --env-file=.env scripts/clean_seeded_data.js
 *   - Thực thi dọn dẹp:     node --env-file=.env scripts/clean_seeded_data.js --execute
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const REAL_INVOICE_REFS = [
  '00075-1411260101',
  '00076-1411260101',
  'HD-TC-20261114-01',
  'HD-TC-20261114-02',
];

async function main() {
  const execute = process.argv.includes('--execute');

  const realImports = await prisma.inventoryTransaction.findMany({
    where: { type: 'IMPORT', referenceCode: { in: REAL_INVOICE_REFS } },
  });

  const realProductQtyById = new Map();
  for (const imp of realImports) {
    if (imp.productId) {
      realProductQtyById.set(imp.productId, (realProductQtyById.get(imp.productId) || 0) + imp.quantity);
    }
  }
  const realProductIds = [...realProductQtyById.keys()];

  console.log(`Tìm thấy ${realProductIds.length} sản phẩm thực tế từ 4 hóa đơn gốc.`);

  if (!execute) {
    console.log('[DRY-RUN] Thêm cờ --execute để thực hiện dọn dữ liệu mẫu.');
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderInvoice.deleteMany();
    await tx.orderItem.deleteMany();
    await tx.order.deleteMany();
    await tx.transaction.deleteMany();

    await tx.inventoryTransaction.deleteMany({
      where: {
        OR: [
          { referenceCode: null },
          { referenceCode: { notIn: REAL_INVOICE_REFS } },
          { type: { not: 'IMPORT' } },
        ],
      },
    });

    if (realProductIds.length > 0) {
      await tx.product.deleteMany({
        where: { id: { notIn: realProductIds } },
      });

      for (const [productId, exactQty] of realProductQtyById.entries()) {
        await tx.product.update({
          where: { id: productId },
          data: { stockQuantity: exactQty },
        });
      }
    }
  });

  console.log('Đã dọn xong toàn bộ dữ liệu mẫu, giữ nguyên sản phẩm hóa đơn thật và nhân sự/ca làm.');
}

main()
  .catch((err) => {
    console.error('Lỗi khi dọn dữ liệu:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
