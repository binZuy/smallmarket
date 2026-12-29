import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { vnDateKey } from '@/lib/time';
import { calculateLineTax, type TaxMode } from '@/lib/minvoice/tax';
import { resolveInvoiceSeries } from '@/lib/minvoice/mapper';
import { getRequestRole } from '@/lib/auth';

export const preferredRegion = 'sin1';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const isAdmin = (await getRequestRole(request)) === 'admin';
    const orders = await prisma.order.findMany({
      include: {
        items: true,
        invoice: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      ...(isAdmin ? {} : { take: 50 }),
    });

    if (!isAdmin) {
      const sanitized = orders.map(
        ({
          totalCostPrice: _tc,
          profit: _p,
          realProfit: _rp,
          totalInputVat: _iv,
          items,
          ...orderRest
        }) => ({
          ...orderRest,
          items: items.map(({ costPrice: _c, inputVat: _iiv, ...itemRest }) => itemRest),
        })
      );
      return NextResponse.json(sanitized);
    }

    return NextResponse.json(orders);
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    return NextResponse.json(
      { error: 'Failed to fetch orders', message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items, notes, expectedTotal, paymentMethod, taxMode, issueInvoice, buyer } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: 'Đơn hàng phải chứa ít nhất 1 sản phẩm' },
        { status: 400 }
      );
    }

    const resolvedPaymentMethod =
      paymentMethod === 'TRANSFER' || paymentMethod === 'CASH_AND_TRANSFER' ? paymentMethod : 'CASH';
    const resolvedTaxMode: TaxMode = taxMode === 'EXCLUSIVE' ? 'EXCLUSIVE' : 'INCLUSIVE';

    // Gộp số lượng theo sản phẩm. Giá và tên luôn lấy từ database, không tin dữ liệu trình duyệt gửi lên.
    const quantityByProduct = new Map<string, number>();
    for (const item of items) {
      const quantity = Number(item?.quantity);
      if (typeof item?.productId !== 'string' || !item.productId) {
        return NextResponse.json({ error: 'Đơn hàng có món không thuộc danh mục sản phẩm' }, { status: 400 });
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
        return NextResponse.json({ error: 'Số lượng không hợp lệ' }, { status: 400 });
      }
      quantityByProduct.set(item.productId, (quantityByProduct.get(item.productId) || 0) + quantity);
    }

    const products = await prisma.product.findMany({
      where: { id: { in: [...quantityByProduct.keys()] }, isAvailable: true },
    });
    if (products.length !== quantityByProduct.size) {
      return NextResponse.json(
        { error: 'Có sản phẩm không còn bán, vui lòng tải lại danh sách' },
        { status: 400 }
      );
    }

    let totalSellingPrice = 0;
    let totalCostPrice = 0;
    let totalBeforeVat = 0;
    let totalOutputVat = 0;
    let totalInputVat = 0;
    let realProfit = 0;

    const formattedItems = products.map((product) => {
      const quantity = quantityByProduct.get(product.id)!;
      const tax = calculateLineTax({
        sellingPrice: product.sellingPrice,
        costPrice: product.costPrice,
        quantity,
        vatRate: product.vatRate,
        taxMode: resolvedTaxMode,
        hasInputInvoice: product.hasInputInvoice,
        costIncludesVat: product.costIncludesVat,
      });

      totalSellingPrice += tax.lineTotal;
      totalCostPrice += product.costPrice * quantity;
      totalBeforeVat += tax.lineBeforeVat;
      totalOutputVat += tax.outputVat;
      totalInputVat += tax.inputVat;
      realProfit += tax.realProfit;

      return {
        productId: product.id,
        productName: product.name,
        unit: product.unit,
        vatRate: tax.vatRate,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
        quantity,
        unitPriceBeforeVat: tax.unitPriceBeforeVat,
        lineBeforeVat: tax.lineBeforeVat,
        outputVat: tax.outputVat,
        inputVat: tax.inputVat,
      };
    });

    // Giá trên màn hình thu ngân đã cũ: không lưu đơn, trả giá mới để thu đúng tiền.
    if (expectedTotal !== undefined && Number(expectedTotal) !== totalSellingPrice) {
      return NextResponse.json(
        {
          error: 'Giá sản phẩm vừa thay đổi. Vui lòng kiểm tra lại tổng tiền rồi chốt đơn.',
          prices: products.map((p) => ({ id: p.id, sellingPrice: p.sellingPrice })),
        },
        { status: 409 }
      );
    }

    const profit = totalSellingPrice - totalCostPrice;

    // Generate unique order code
    const dateStr = vnDateKey().replace(/-/g, '');
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `HD-${dateStr}-${randomSuffix}`;

    const shouldCreateInvoice =
      Boolean(issueInvoice) || process.env.MINVOICE_AUTO_ISSUE_ALL === 'true';
    const buyerType = buyer?.buyerType === 'BUSINESS' ? 'BUSINESS' : 'RETAIL';

    if (shouldCreateInvoice && buyerType === 'BUSINESS') {
      if (!buyer?.buyerLegalName?.trim() || !buyer?.buyerTaxCode?.trim()) {
        return NextResponse.json(
          { error: 'Xuất hóa đơn công ty cần nhập đủ Tên đơn vị và Mã số thuế' },
          { status: 400 }
        );
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          orderCode,
          totalSellingPrice,
          totalCostPrice,
          profit,
          paymentMethod: resolvedPaymentMethod,
          taxMode: resolvedTaxMode,
          totalBeforeVat,
          totalOutputVat,
          totalInputVat,
          realProfit,
          notes: notes || null,
          items: {
            create: formattedItems,
          },
          ...(shouldCreateInvoice && {
            invoice: {
              create: {
                keyApi: orderCode,
                status: 'PENDING',
                invoiceSeries: resolveInvoiceSeries(),
                buyerType,
                buyerDisplayName:
                  buyer?.buyerDisplayName?.trim() || 'Khách lẻ không lấy hóa đơn',
                buyerLegalName: buyer?.buyerLegalName?.trim() || null,
                buyerTaxCode: buyer?.buyerTaxCode?.trim() || null,
                buyerAddress: buyer?.buyerAddress?.trim() || null,
                buyerEmail: buyer?.buyerEmail?.trim() || null,
                buyerPhone: buyer?.buyerPhone?.trim() || null,
                buyerCitizenId: buyer?.buyerCitizenId?.trim() || null,
                totalBeforeVat,
                totalVat: totalOutputVat,
                totalAmount: totalSellingPrice,
              },
            },
          }),
        },
        include: {
          items: true,
          invoice: true,
        },
      });

      // Update inventory and log stock export for tracked products
      for (const item of formattedItems) {
        if (item.productId) {
          // Decrement product stockQuantity
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockQuantity: {
                decrement: item.quantity,
              },
            },
          }).catch((err) => {
            console.warn(`Could not update stock for product ${item.productId}:`, err.message);
          });

          // Create inventory transaction record
          await tx.inventoryTransaction.create({
            data: {
              type: 'EXPORT',
              productId: item.productId,
              productName: item.productName,
              quantity: item.quantity,
              unitPrice: item.sellingPrice,
              totalAmount: item.sellingPrice * item.quantity,
              referenceCode: orderCode,
              notes: `Bán hàng tại quầy - Đơn #${orderCode}`,
            },
          }).catch((err) => {
            console.warn(`Could not log export transaction for product ${item.productId}:`, err.message);
          });
        }
      }

      return newOrder;
    });

    const isAdmin = (await getRequestRole(request)) === 'admin';
    if (!isAdmin) {
      const {
        totalCostPrice: _tc,
        profit: _p,
        realProfit: _rp,
        totalInputVat: _iv,
        items: savedItems,
        ...orderRest
      } = order;
      return NextResponse.json(
        {
          ...orderRest,
          items: savedItems.map(({ costPrice: _c, inputVat: _iiv, ...itemRest }) => itemRest),
        },
        { status: 201 }
      );
    }

    return NextResponse.json(order, { status: 201 });
  } catch (error: any) {
    console.error('Error creating order:', error);
    return NextResponse.json(
      { error: 'Failed to create order', message: error.message },
      { status: 500 }
    );
  }
}
