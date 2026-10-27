import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { MoneyUtil } from '../utils/money';

export class ReportService {
  /**
   * Top selling items by quantity and profit
   */
  static async getTopSellingItems(
    shopId: string,
    options: { startDate?: Date; endDate?: Date; limit?: number }
  ) {
    const limit = options.limit || 20;
    const where: any = {
      sale: { shop_id: shopId },
    };

    if (options.startDate || options.endDate) {
      where.sale.sold_at = {};
      if (options.startDate) where.sale.sold_at.gte = options.startDate;
      if (options.endDate) where.sale.sold_at.lte = options.endDate;
    }

    const saleItems = await prisma.saleItem.findMany({
      where,
      include: {
        item: true,
      },
    });

    const itemMap = new Map<
      string,
      {
        itemId: string;
        name: string;
        unit: string;
        barcode: string | null;
        internalCode: string;
        totalQty: Decimal;
        totalRevenue: Decimal;
        totalProfit: Decimal;
        saleCount: number;
      }
    >();

    for (const line of saleItems) {
      const existing = itemMap.get(line.item_id) || {
        itemId: line.item_id,
        name: line.item?.name || 'Unknown',
        unit: line.item?.unit || 'PCS',
        barcode: line.item?.barcode || null,
        internalCode: line.item?.internal_code || '',
        totalQty: new Decimal(0),
        totalRevenue: new Decimal(0),
        totalProfit: new Decimal(0),
        saleCount: 0,
      };

      const qty = new Decimal(line.qty);
      const rev = new Decimal(line.selling_rate).times(qty);
      const prof = new Decimal(line.profit);

      existing.totalQty = existing.totalQty.plus(qty);
      existing.totalRevenue = existing.totalRevenue.plus(rev);
      existing.totalProfit = existing.totalProfit.plus(prof);
      existing.saleCount += 1;

      itemMap.set(line.item_id, existing);
    }

    const sorted = Array.from(itemMap.values())
      .sort((a, b) => b.totalQty.comparedTo(a.totalQty))
      .slice(0, limit)
      .map((entry) => ({
        itemId: entry.itemId,
        name: entry.name,
        unit: entry.unit,
        barcode: entry.barcode,
        internalCode: entry.internalCode,
        totalQty: MoneyUtil.toNumber(entry.totalQty),
        totalRevenue: MoneyUtil.toNumber(entry.totalRevenue),
        totalProfit: MoneyUtil.toNumber(entry.totalProfit),
        saleCount: entry.saleCount,
      }));

    return sorted;
  }

  /**
   * Most purchased items by quantity bought over a selectable period
   */
  static async getMostPurchasedItems(
    shopId: string,
    options: { startDate?: Date; endDate?: Date; limit?: number }
  ) {
    const limit = options.limit || 20;
    const where: any = { shop_id: shopId };

    if (options.startDate || options.endDate) {
      where.purchased_at = {};
      if (options.startDate) where.purchased_at.gte = options.startDate;
      if (options.endDate) where.purchased_at.lte = options.endDate;
    }

    const purchases = await prisma.stockPurchase.findMany({
      where,
      include: {
        item: true,
      },
    });

    const purchaseMap = new Map<
      string,
      {
        itemId: string;
        name: string;
        unit: string;
        barcode: string | null;
        internalCode: string;
        totalQty: Decimal;
        totalSpent: Decimal;
        purchaseCount: number;
      }
    >();

    for (const p of purchases) {
      const existing = purchaseMap.get(p.item_id) || {
        itemId: p.item_id,
        name: p.item?.name || 'Unknown',
        unit: p.item?.unit || 'PCS',
        barcode: p.item?.barcode || null,
        internalCode: p.item?.internal_code || '',
        totalQty: new Decimal(0),
        totalSpent: new Decimal(0),
        purchaseCount: 0,
      };

      const qty = new Decimal(p.qty);
      const spent = new Decimal(p.purchase_rate).times(qty);

      existing.totalQty = existing.totalQty.plus(qty);
      existing.totalSpent = existing.totalSpent.plus(spent);
      existing.purchaseCount += 1;

      purchaseMap.set(p.item_id, existing);
    }

    const sorted = Array.from(purchaseMap.values())
      .sort((a, b) => b.totalQty.comparedTo(a.totalQty))
      .slice(0, limit)
      .map((entry) => ({
        itemId: entry.itemId,
        name: entry.name,
        unit: entry.unit,
        barcode: entry.barcode,
        internalCode: entry.internalCode,
        totalQty: MoneyUtil.toNumber(entry.totalQty),
        totalSpent: MoneyUtil.toNumber(entry.totalSpent),
        purchaseCount: entry.purchaseCount,
      }));

    return sorted;
  }

  /**
   * Helper to convert data rows to CSV string
   */
  static generateCSV(headers: string[], rows: any[][]): string {
    const escape = (val: any) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const headerLine = headers.map(escape).join(',');
    const dataLines = rows.map((r) => r.map(escape).join(','));
    return [headerLine, ...dataLines].join('\n');
  }
}
