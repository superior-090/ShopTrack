import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { AppError } from '../middleware/error.middleware';
import { MoneyUtil } from '../utils/money';
import { ItemService } from './item.service';

export interface AddStockInput {
  itemId?: string;
  barcode?: string;
  name?: string;
  unit?: string;
  qty: number;
  purchaseRate: number;
  sellingRate?: number;
  supplierName?: string;
  notes?: string;
  reorderLevel?: number;
}

export class StockService {
  /**
   * Add stock (stock-in purchase) with weighted average cost calculation
   */
  static async addStock(shopId: string, input: AddStockInput) {
    if (input.qty <= 0) {
      throw new AppError('Quantity must be greater than 0', 400, 'INVALID_QTY');
    }
    if (input.purchaseRate < 0) {
      throw new AppError('Purchase rate cannot be negative', 400, 'INVALID_PURCHASE_RATE');
    }

    return await prisma.$transaction(async (tx) => {
      let item: any = null;

      // 1. Identify or create item
      if (input.itemId) {
        item = await tx.item.findFirst({
          where: { id: input.itemId, shop_id: shopId },
        });
      } else if (input.barcode) {
        item = await tx.item.findFirst({
          where: { barcode: input.barcode.trim(), shop_id: shopId },
        });
      }

      // If item does not exist, create it inline
      if (!item) {
        if (!input.name || !input.name.trim()) {
          throw new AppError(
            'Item name is required to create a new item for inward stock',
            400,
            'ITEM_NAME_REQUIRED'
          );
        }

        const internalCode = await ItemService.generateInternalCode(shopId);
        const sellingRate = input.sellingRate !== undefined 
          ? input.sellingRate 
          : input.purchaseRate * 1.2; // default 20% margin if not provided

        item = await tx.item.create({
          data: {
            shop_id: shopId,
            name: input.name.trim(),
            barcode: input.barcode?.trim() || null,
            internal_code: internalCode,
            unit: input.unit || 'PCS',
            purchase_rate: MoneyUtil.toFixed(input.purchaseRate),
            selling_rate: MoneyUtil.toFixed(sellingRate),
            stock_qty: '0.00',
            reorder_level: MoneyUtil.toFixed(input.reorderLevel || 5),
            is_active: true,
          },
        });
      }

      // 2. Compute new weighted average cost
      const oldQty = new Decimal(item.stock_qty);
      const oldAvgRate = new Decimal(item.purchase_rate);
      const newInwardQty = new Decimal(input.qty);
      const newInwardRate = new Decimal(input.purchaseRate);

      const newAvgCost = MoneyUtil.calculateWeightedAverageCost(
        oldQty,
        oldAvgRate,
        newInwardQty,
        newInwardRate
      );

      const newTotalStock = oldQty.plus(newInwardQty);

      // 3. Update Item record
      const updateData: any = {
        purchase_rate: newAvgCost.toFixed(2),
        stock_qty: newTotalStock.toFixed(2),
      };

      if (input.sellingRate !== undefined && input.sellingRate > 0) {
        updateData.selling_rate = MoneyUtil.toFixed(input.sellingRate);
      }

      const updatedItem = await tx.item.update({
        where: { id: item.id },
        data: updateData,
      });

      // 4. Log stock_purchases record
      const purchase = await tx.stockPurchase.create({
        data: {
          shop_id: shopId,
          item_id: item.id,
          qty: newInwardQty.toFixed(2),
          purchase_rate: newInwardRate.toFixed(2),
          supplier_name: input.supplierName?.trim() || null,
          notes: input.notes?.trim() || null,
        },
      });

      return {
        purchase: {
          id: purchase.id,
          itemId: item.id,
          itemName: item.name,
          qty: MoneyUtil.toNumber(purchase.qty),
          purchaseRate: MoneyUtil.toNumber(purchase.purchase_rate),
          supplierName: purchase.supplier_name,
          purchasedAt: purchase.purchased_at,
        },
        item: {
          ...updatedItem,
          purchase_rate: MoneyUtil.toNumber(updatedItem.purchase_rate),
          selling_rate: MoneyUtil.toNumber(updatedItem.selling_rate),
          stock_qty: MoneyUtil.toNumber(updatedItem.stock_qty),
          reorder_level: MoneyUtil.toNumber(updatedItem.reorder_level),
          previousAvgCost: MoneyUtil.toNumber(oldAvgRate),
          newAvgCost: MoneyUtil.toNumber(newAvgCost),
        },
      };
    });
  }

  /**
   * Manual stock adjustment with reason (Audit Trail)
   */
  static async adjustStock(
    shopId: string,
    userId: string,
    data: {
      itemId: string;
      newQty: number;
      reason: string;
    }
  ) {
    if (data.newQty < 0) {
      throw new AppError('New quantity cannot be negative', 400, 'INVALID_QTY');
    }
    if (!data.reason || !data.reason.trim()) {
      throw new AppError('Adjustment reason is mandatory for audit logging', 400, 'REASON_REQUIRED');
    }

    return await prisma.$transaction(async (tx) => {
      const item = await tx.item.findFirst({
        where: { id: data.itemId, shop_id: shopId },
      });

      if (!item) {
        throw new AppError('Item not found', 404, 'ITEM_NOT_FOUND');
      }

      const prevQty = new Decimal(item.stock_qty);
      const targetQty = new Decimal(data.newQty);
      const diffQty = targetQty.minus(prevQty);

      const adjustment = await tx.stockAdjustment.create({
        data: {
          shop_id: shopId,
          item_id: item.id,
          previous_qty: prevQty.toFixed(2),
          new_qty: targetQty.toFixed(2),
          change_qty: diffQty.toFixed(2),
          reason: data.reason.trim(),
          adjusted_by: userId,
        },
      });

      const updatedItem = await tx.item.update({
        where: { id: item.id },
        data: {
          stock_qty: targetQty.toFixed(2),
        },
      });

      return {
        adjustment: {
          id: adjustment.id,
          itemId: item.id,
          itemName: item.name,
          previousQty: MoneyUtil.toNumber(adjustment.previous_qty),
          newQty: MoneyUtil.toNumber(adjustment.new_qty),
          changeQty: MoneyUtil.toNumber(adjustment.change_qty),
          reason: adjustment.reason,
          createdAt: adjustment.created_at,
        },
        item: {
          ...updatedItem,
          stock_qty: MoneyUtil.toNumber(updatedItem.stock_qty),
        },
      };
    });
  }

  /**
   * List purchase history
   */
  static async listPurchases(
    shopId: string,
    options: { page?: number; limit?: number; itemId?: string }
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { shop_id: shopId };
    if (options.itemId) where.item_id = options.itemId;

    const [total, purchases] = await Promise.all([
      prisma.stockPurchase.count({ where }),
      prisma.stockPurchase.findMany({
        where,
        skip,
        take: limit,
        orderBy: { purchased_at: 'desc' },
        include: { item: true },
      }),
    ]);

    return {
      purchases: purchases.map((p) => ({
        id: p.id,
        itemId: p.item_id,
        itemName: p.item?.name,
        unit: p.item?.unit,
        qty: MoneyUtil.toNumber(p.qty),
        purchaseRate: MoneyUtil.toNumber(p.purchase_rate),
        totalCost: MoneyUtil.toNumber(new Decimal(p.qty).times(new Decimal(p.purchase_rate))),
        supplierName: p.supplier_name,
        notes: p.notes,
        purchasedAt: p.purchased_at,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * List stock adjustments audit log
   */
  static async listAdjustments(
    shopId: string,
    options: { page?: number; limit?: number; itemId?: string }
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(100, Math.max(1, options.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = { shop_id: shopId };
    if (options.itemId) where.item_id = options.itemId;

    const [total, adjustments] = await Promise.all([
      prisma.stockAdjustment.count({ where }),
      prisma.stockAdjustment.findMany({
        where,
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: { item: true },
      }),
    ]);

    return {
      adjustments: adjustments.map((a) => ({
        id: a.id,
        itemId: a.item_id,
        itemName: a.item?.name,
        previousQty: MoneyUtil.toNumber(a.previous_qty),
        newQty: MoneyUtil.toNumber(a.new_qty),
        changeQty: MoneyUtil.toNumber(a.change_qty),
        reason: a.reason,
        adjustedBy: a.adjusted_by,
        createdAt: a.created_at,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
