import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { MoneyUtil } from '../utils/money';

export interface CreateSaleInput {
  customerId?: string | null;
  paymentType: 'CASH' | 'UPI' | 'CREDIT' | 'PARTIAL';
  amountPaid?: number;
  idempotencyKey?: string;
  items: Array<{
    itemId: string;
    qty: number;
    sellingRate?: number; // Optional override, defaults to item.selling_rate
  }>;
}

export class SaleService {
  /**
   * Auto-generate sequential invoice number per shop, e.g. INV-00001
   */
  static async generateInvoiceNo(tx: any, shopId: string): Promise<string> {
    const count = await tx.sale.count({
      where: { shop_id: shopId },
    });
    const nextSeq = count + 1;
    let inv = `INV-${String(nextSeq).padStart(5, '0')}`;

    let exists = await tx.sale.findFirst({
      where: { shop_id: shopId, invoice_no: inv },
    });
    let attempt = nextSeq + 1;
    while (exists) {
      inv = `INV-${String(attempt).padStart(5, '0')}`;
      exists = await tx.sale.findFirst({
        where: { shop_id: shopId, invoice_no: inv },
      });
      attempt++;
    }
    return inv;
  }

  /**
   * Complete a sale inside a DB transaction with stock deduction and profit locking
   */
  static async createSale(shopId: string, userId: string, input: CreateSaleInput) {
    if (!input.items || input.items.length === 0) {
      throw new AppError('Sale must contain at least one item', 400, 'EMPTY_SALE');
    }

    // Check idempotency key first if provided
    if (input.idempotencyKey) {
      const existingSale = await prisma.sale.findUnique({
        where: {
          shop_id_idempotency_key: {
            shop_id: shopId,
            idempotency_key: input.idempotencyKey,
          },
        },
        include: {
          customer: true,
          items: {
            include: { item: true },
          },
        },
      });

      if (existingSale) {
        // Return existing sale to prevent duplicate charging
        return this.formatSale(existingSale);
      }
    }

    // If CREDIT or PARTIAL, customer is required
    if ((input.paymentType === 'CREDIT' || input.paymentType === 'PARTIAL') && !input.customerId) {
      throw new AppError('Customer must be selected for Credit or Partial payment sales', 400, 'CUSTOMER_REQUIRED');
    }

    const maxRetries = 3;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await prisma.$transaction(async (tx) => {
          // 1. Fetch shop configuration (allow_negative_stock)
          const shop = await tx.shop.findUnique({
            where: { id: shopId },
          });

          if (!shop) {
            throw new AppError('Shop not found', 404, 'SHOP_NOT_FOUND');
          }

          // 2. Fetch all items in sale
          const itemIds = input.items.map((i) => i.itemId);
          const dbItems = await tx.item.findMany({
            where: {
              shop_id: shopId,
              id: { in: itemIds },
            },
          });

          const itemMap = new Map(dbItems.map((item) => [item.id, item]));

          // 3. Validate stock & calculate totals
          let totalAmount = new Decimal(0);
          let totalProfit = new Decimal(0);
          const saleItemsToCreate: any[] = [];

          for (const cartItem of input.items) {
            const dbItem = itemMap.get(cartItem.itemId);
            if (!dbItem) {
              throw new AppError(`Item not found with id ${cartItem.itemId}`, 404, 'ITEM_NOT_FOUND');
            }

            if (!dbItem.is_active) {
              throw new AppError(`Item "${dbItem.name}" is deactivated and cannot be sold`, 400, 'ITEM_INACTIVE');
            }

            const qty = new Decimal(cartItem.qty);
            if (qty.lessThanOrEqualTo(0)) {
              throw new AppError(`Quantity for "${dbItem.name}" must be greater than zero`, 400, 'INVALID_QTY');
            }

            const currentStock = new Decimal(dbItem.stock_qty);
            if (!shop.allow_negative_stock && currentStock.lessThan(qty)) {
              throw new AppError(
                `Insufficient stock for "${dbItem.name}". Available: ${currentStock.toString()} ${dbItem.unit}, Requested: ${qty.toString()}`,
                400,
                'INSUFFICIENT_STOCK'
              );
            }

            const sellingRate = cartItem.sellingRate !== undefined 
              ? new Decimal(cartItem.sellingRate) 
              : new Decimal(dbItem.selling_rate);

            const costRateAtSale = new Decimal(dbItem.purchase_rate);
            const lineTotal = sellingRate.times(qty).toDecimalPlaces(2);
            const lineProfit = MoneyUtil.calculateLineProfit(sellingRate, costRateAtSale, qty);

            totalAmount = totalAmount.plus(lineTotal);
            totalProfit = totalProfit.plus(lineProfit);

            saleItemsToCreate.push({
              itemId: dbItem.id,
              qty,
              sellingRate,
              costRateAtSale,
              profit: lineProfit,
              currentStock,
            });
          }

          // Calculate amount paid based on payment type
          let amountPaid: Decimal;
          if (input.paymentType === 'CASH' || input.paymentType === 'UPI') {
            amountPaid = totalAmount;
          } else if (input.paymentType === 'CREDIT') {
            amountPaid = new Decimal(0);
          } else {
            // PARTIAL
            const paidNum = input.amountPaid !== undefined ? input.amountPaid : 0;
            amountPaid = new Decimal(paidNum).toDecimalPlaces(2);
            if (amountPaid.greaterThan(totalAmount)) {
              throw new AppError('Amount paid cannot be greater than total bill amount', 400, 'OVERPAID');
            }
          }

          // 4. Generate invoice number
          const invoiceNo = await this.generateInvoiceNo(tx, shopId);

          // 5. Create Sale Record
          const sale = await tx.sale.create({
            data: {
              shop_id: shopId,
              invoice_no: invoiceNo,
              customer_id: input.customerId || null,
              total_amount: totalAmount.toFixed(2),
              total_profit: totalProfit.toFixed(2),
              amount_paid: amountPaid.toFixed(2),
              payment_type: input.paymentType,
              idempotency_key: input.idempotencyKey || null,
              created_by: userId,
              items: {
                create: saleItemsToCreate.map((item) => ({
                  item_id: item.itemId,
                  qty: item.qty.toFixed(2),
                  selling_rate: item.sellingRate.toFixed(2),
                  cost_rate_at_sale: item.costRateAtSale.toFixed(2),
                  profit: item.profit.toFixed(2),
                })),
              },
            },
            include: {
              customer: true,
              items: {
                include: { item: true },
              },
            },
          });

          // 6. Deduct stock for each item using guarded update
          for (const item of saleItemsToCreate) {
            if (!shop.allow_negative_stock) {
              // Guarded update ensures concurrent sales don't make stock negative
              const updateResult = await tx.item.updateMany({
                where: {
                  id: item.itemId,
                  shop_id: shopId,
                  stock_qty: { gte: item.qty.toFixed(2) },
                },
                data: {
                  stock_qty: {
                    decrement: item.qty.toFixed(2),
                  },
                },
              });

              if (updateResult.count === 0) {
                throw new AppError(
                  'Stock changed concurrently. Please try billing again.',
                  409,
                  'CONCURRENT_STOCK_UPDATE'
                );
              }
            } else {
              await tx.item.update({
                where: { id: item.itemId },
                data: {
                  stock_qty: {
                    decrement: item.qty.toFixed(2),
                  },
                },
              });
            }
          }

          return this.formatSale(sale);
        });
      } catch (err: any) {
        const isInvoiceCollision =
          err?.code === 'P2002' &&
          (String(err?.message || '').includes('invoice_no') ||
            String(err?.meta?.target || '').includes('invoice_no'));

        if (attempt < maxRetries && isInvoiceCollision) {
          await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
          continue;
        }
        throw err;
      }
    }
    throw new AppError('Failed to complete sale after retrying', 500, 'TRANSACTION_FAILED');
  }

  /**
   * List sales for a shop with pagination and filters
   */
  static async listSales(
    shopId: string,
    options: {
      page?: number;
      limit?: number;
      startDate?: Date;
      endDate?: Date;
      customerId?: string;
      paymentType?: string;
    }
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { shop_id: shopId };

    if (options.customerId) {
      where.customer_id = options.customerId;
    }

    if (options.paymentType) {
      where.payment_type = options.paymentType;
    }

    if (options.startDate || options.endDate) {
      where.sold_at = {};
      if (options.startDate) where.sold_at.gte = options.startDate;
      if (options.endDate) where.sold_at.lte = options.endDate;
    }

    const [total, sales] = await Promise.all([
      prisma.sale.count({ where }),
      prisma.sale.findMany({
        where,
        skip,
        take: limit,
        orderBy: { sold_at: 'desc' },
        include: {
          customer: true,
          creator: {
            select: { id: true, name: true, email: true },
          },
          items: {
            include: { item: true },
          },
        },
      }),
    ]);

    return {
      sales: sales.map(this.formatSale),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single sale by ID or invoice number
   */
  static async getSaleById(shopId: string, id: string) {
    const sale = await prisma.sale.findFirst({
      where: {
        shop_id: shopId,
        OR: [{ id }, { invoice_no: id }],
      },
      include: {
        customer: true,
        creator: {
          select: { id: true, name: true, email: true },
        },
        items: {
          include: { item: true },
        },
      },
    });

    if (!sale) {
      throw new AppError('Sale invoice not found', 404, 'SALE_NOT_FOUND');
    }

    return this.formatSale(sale);
  }

  /**
   * Helper to format Decimal fields cleanly
   */
  static formatSale(sale: any) {
    return {
      id: sale.id,
      shopId: sale.shop_id,
      invoiceNo: sale.invoice_no,
      customerId: sale.customer_id,
      customer: sale.customer
        ? {
            id: sale.customer.id,
            name: sale.customer.name,
            whatsappNumber: sale.customer.whatsapp_number,
          }
        : null,
      totalAmount: MoneyUtil.toNumber(sale.total_amount),
      totalProfit: MoneyUtil.toNumber(sale.total_profit),
      amountPaid: MoneyUtil.toNumber(sale.amount_paid),
      dueAmount: MoneyUtil.toNumber(
        new Decimal(sale.total_amount).minus(new Decimal(sale.amount_paid))
      ),
      paymentType: sale.payment_type,
      idempotencyKey: sale.idempotency_key,
      soldAt: sale.sold_at,
      createdBy: sale.creator ? sale.creator.name : sale.created_by,
      items: sale.items?.map((line: any) => ({
        id: line.id,
        itemId: line.item_id,
        name: line.item?.name || 'Unknown Item',
        unit: line.item?.unit || 'PCS',
        barcode: line.item?.barcode || null,
        internalCode: line.item?.internal_code || '',
        qty: MoneyUtil.toNumber(line.qty),
        sellingRate: MoneyUtil.toNumber(line.selling_rate),
        costRateAtSale: MoneyUtil.toNumber(line.cost_rate_at_sale),
        lineTotal: MoneyUtil.toNumber(new Decimal(line.selling_rate).times(new Decimal(line.qty))),
        profit: MoneyUtil.toNumber(line.profit),
      })),
    };
  }
}
