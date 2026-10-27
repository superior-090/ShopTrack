import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { MoneyUtil } from '../utils/money';

export interface ItemForecastResult {
  itemId: string;
  name: string;
  unit: string;
  barcode: string | null;
  internalCode: string;
  purchaseRate: number;
  sellingRate: number;
  currentStock: number;
  reorderLevel: number;
  salesLast30Days: number;
  salesLast7Days: number;
  avgDailySales30d: number;
  avgDailySalesWeighted: number;
  daysOfStockLeft: number | null; // null if velocity is 0
  suggestedQty: number;
  estimatedCost: number;
  velocityCategory: 'FAST_MOVING' | 'NORMAL' | 'SLOW_MOVING' | 'DEAD_STOCK';
  daysSinceLastSale: number | null;
  urgency: 'OUT_OF_STOCK' | 'CRITICAL' | 'REORDER_NOW' | 'ADEQUATE' | 'OVERSTOCKED';
}

export class ForecastEngine {
  /**
   * Pure calculation: weighted daily average sales
   * Weights: Last 7 days get weight 2x, remaining 23 days get weight 1x.
   * Total effective days = 7 * 2 + 23 * 1 = 14 + 23 = 37 effective day-weights.
   */
  static calculateWeightedAvgDailySales(
    salesLast7Days: number,
    salesLast30Days: number
  ): number {
    const older23DaysSales = Math.max(0, salesLast30Days - salesLast7Days);
    const weightedSum = salesLast7Days * 2 + older23DaysSales * 1;
    const effectiveDays = 7 * 2 + 23; // 37
    const avg = weightedSum / effectiveDays;
    return Number(avg.toFixed(3));
  }

  /**
   * Pure calculation: suggested reorder quantity
   * suggested_qty = max(0, ceil(avg_daily_sales * days_until_next_restock + safety_buffer - current_stock))
   * safety_buffer default: (safetyBufferPct / 100) * leadTimeDemand
   */
  static calculateSuggestedReorderQty(
    avgDailySales: number,
    currentStock: number,
    daysUntilNextRestock: number = 7,
    safetyBufferPct: number = 20
  ): { suggestedQty: number; safetyBuffer: number; leadTimeDemand: number } {
    if (avgDailySales <= 0) {
      // If no sales history, return 0 or rely on reorderLevel if current stock is 0
      return { suggestedQty: 0, safetyBuffer: 0, leadTimeDemand: 0 };
    }

    const leadTimeDemand = avgDailySales * daysUntilNextRestock;
    const safetyBuffer = (safetyBufferPct / 100) * leadTimeDemand;
    const requiredStock = leadTimeDemand + safetyBuffer;
    const needed = requiredStock - currentStock;

    const suggestedQty = Math.max(0, Math.ceil(needed));
    return {
      suggestedQty,
      safetyBuffer: Number(safetyBuffer.toFixed(2)),
      leadTimeDemand: Number(leadTimeDemand.toFixed(2)),
    };
  }

  /**
   * Determine velocity category based on sales velocity and age of last sale
   */
  static categorizeVelocity(
    salesLast30Days: number,
    avgDailySalesWeighted: number,
    daysSinceLastSale: number | null
  ): 'FAST_MOVING' | 'NORMAL' | 'SLOW_MOVING' | 'DEAD_STOCK' {
    if (salesLast30Days === 0 || (daysSinceLastSale !== null && daysSinceLastSale >= 30)) {
      return 'DEAD_STOCK';
    }
    if (avgDailySalesWeighted >= 2.0) {
      return 'FAST_MOVING';
    }
    if (avgDailySalesWeighted >= 0.5) {
      return 'NORMAL';
    }
    return 'SLOW_MOVING';
  }

  /**
   * Determine restock urgency
   */
  static determineUrgency(
    currentStock: number,
    reorderLevel: number,
    daysOfStockLeft: number | null,
    leadDays: number
  ): 'OUT_OF_STOCK' | 'CRITICAL' | 'REORDER_NOW' | 'ADEQUATE' | 'OVERSTOCKED' {
    if (currentStock <= 0) return 'OUT_OF_STOCK';
    if (daysOfStockLeft !== null && daysOfStockLeft <= 2) return 'CRITICAL';
    if (currentStock <= reorderLevel || (daysOfStockLeft !== null && daysOfStockLeft <= leadDays)) {
      return 'REORDER_NOW';
    }
    if (daysOfStockLeft !== null && daysOfStockLeft > leadDays * 4) {
      return 'OVERSTOCKED';
    }
    return 'ADEQUATE';
  }
}

export class ForecastService {
  /**
   * Run forecasting and reorder calculations for all active items in a shop
   */
  static async getShopForecast(shopId: string): Promise<{
    items: ItemForecastResult[];
    summary: {
      totalItemsEvaluated: number;
      fastMovingCount: number;
      deadStockCount: number;
      itemsToReorderCount: number;
      totalEstimatedRestockCost: number;
    };
    settings: {
      daysUntilNextRestock: number;
      safetyBufferPct: number;
    };
  }> {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { days_until_next_restock: true, safety_buffer_pct: true },
    });

    const leadDays = shop?.days_until_next_restock || 7;
    const safetyPct = shop?.safety_buffer_pct || 20;

    // 1. Fetch active items
    const items = await prisma.item.findMany({
      where: { shop_id: shopId, is_active: true },
    });

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // 2. Fetch sales items over the last 30 days
    const recentSaleItems = await prisma.saleItem.findMany({
      where: {
        sale: {
          shop_id: shopId,
          sold_at: { gte: thirtyDaysAgo },
        },
      },
      select: {
        item_id: true,
        qty: true,
        sale: {
          select: { sold_at: true },
        },
      },
    });

    // 3. Aggregate sales per item
    interface ItemSalesHistory {
      sales30d: Decimal;
      sales7d: Decimal;
      lastSoldAt: Date | null;
    }

    const salesMap = new Map<string, ItemSalesHistory>();
    for (const line of recentSaleItems) {
      const existing = salesMap.get(line.item_id) || {
        sales30d: new Decimal(0),
        sales7d: new Decimal(0),
        lastSoldAt: null,
      };

      const lineQty = new Decimal(line.qty);
      existing.sales30d = existing.sales30d.plus(lineQty);

      if (line.sale.sold_at >= sevenDaysAgo) {
        existing.sales7d = existing.sales7d.plus(lineQty);
      }

      if (!existing.lastSoldAt || line.sale.sold_at > existing.lastSoldAt) {
        existing.lastSoldAt = line.sale.sold_at;
      }

      salesMap.set(line.item_id, existing);
    }

    // 4. Compute forecast metrics per item
    const forecastResults: ItemForecastResult[] = [];
    let totalRestockCost = new Decimal(0);
    let fastMovingCount = 0;
    let deadStockCount = 0;
    let reorderCount = 0;

    for (const item of items) {
      const history = salesMap.get(item.id);
      const sales30d = history ? MoneyUtil.toNumber(history.sales30d) : 0;
      const sales7d = history ? MoneyUtil.toNumber(history.sales7d) : 0;
      const currentStock = MoneyUtil.toNumber(item.stock_qty);
      const reorderLevel = MoneyUtil.toNumber(item.reorder_level);
      const purchaseRate = MoneyUtil.toNumber(item.purchase_rate);

      let daysSinceLastSale: number | null = null;
      if (history?.lastSoldAt) {
        const diffMs = now.getTime() - new Date(history.lastSoldAt).getTime();
        daysSinceLastSale = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
      } else {
        // No sales in 30 days
        daysSinceLastSale = 30;
      }

      // Daily averages
      const avgDailySales30d = Number((sales30d / 30).toFixed(3));
      const avgDailySalesWeighted = ForecastEngine.calculateWeightedAvgDailySales(sales7d, sales30d);

      // Days of stock left
      let daysOfStockLeft: number | null = null;
      if (avgDailySalesWeighted > 0) {
        daysOfStockLeft = Number((currentStock / avgDailySalesWeighted).toFixed(1));
      }

      // Suggested reorder qty
      const { suggestedQty } = ForecastEngine.calculateSuggestedReorderQty(
        avgDailySalesWeighted,
        currentStock,
        leadDays,
        safetyPct
      );

      // If item is completely out of stock or below reorder level but has low sales history, ensure at least reorderLevel
      let finalSuggested = suggestedQty;
      if (finalSuggested === 0 && currentStock <= reorderLevel && reorderLevel > 0) {
        finalSuggested = Math.max(0, Math.ceil(reorderLevel * 2 - currentStock));
      }

      const estimatedCost = MoneyUtil.toNumber(new Decimal(finalSuggested).times(new Decimal(purchaseRate)));

      // Velocity & Urgency
      const velocityCategory = ForecastEngine.categorizeVelocity(
        sales30d,
        avgDailySalesWeighted,
        daysSinceLastSale
      );
      const urgency = ForecastEngine.determineUrgency(
        currentStock,
        reorderLevel,
        daysOfStockLeft,
        leadDays
      );

      if (velocityCategory === 'FAST_MOVING') fastMovingCount++;
      if (velocityCategory === 'DEAD_STOCK') deadStockCount++;
      if (finalSuggested > 0) {
        reorderCount++;
        totalRestockCost = totalRestockCost.plus(new Decimal(estimatedCost));
      }

      forecastResults.push({
        itemId: item.id,
        name: item.name,
        unit: item.unit,
        barcode: item.barcode,
        internalCode: item.internal_code,
        purchaseRate,
        sellingRate: MoneyUtil.toNumber(item.selling_rate),
        currentStock,
        reorderLevel,
        salesLast30Days: sales30d,
        salesLast7Days: sales7d,
        avgDailySales30d,
        avgDailySalesWeighted,
        daysOfStockLeft,
        suggestedQty: finalSuggested,
        estimatedCost,
        velocityCategory,
        daysSinceLastSale,
        urgency,
      });
    }

    // Sort by urgency and suggestedQty
    const urgencyWeight: Record<string, number> = {
      OUT_OF_STOCK: 1,
      CRITICAL: 2,
      REORDER_NOW: 3,
      ADEQUATE: 4,
      OVERSTOCKED: 5,
    };

    forecastResults.sort((a, b) => {
      const uA = urgencyWeight[a.urgency] || 99;
      const uB = urgencyWeight[b.urgency] || 99;
      if (uA !== uB) return uA - uB;
      return b.suggestedQty - a.suggestedQty;
    });

    return {
      items: forecastResults,
      summary: {
        totalItemsEvaluated: items.length,
        fastMovingCount,
        deadStockCount,
        itemsToReorderCount: reorderCount,
        totalEstimatedRestockCost: MoneyUtil.toNumber(totalRestockCost),
      },
      settings: {
        daysUntilNextRestock: leadDays,
        safetyBufferPct: safetyPct,
      },
    };
  }

  /**
   * Generate "What to Buy" purchase list formatted for suppliers or WhatsApp sharing
   */
  static async getWhatToBuy(shopId: string) {
    const forecast = await this.getShopForecast(shopId);
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { name: true, phone: true },
    });

    // Filter items where suggestedQty > 0
    const itemsToBuy = forecast.items.filter((item) => item.suggestedQty > 0);

    // Build supplier-friendly text message for WhatsApp
    let whatsappMessage = `*Purchase Order - ${shop?.name || 'ShopTrack'}*\n`;
    whatsappMessage += `Date: ${new Date().toLocaleDateString('en-IN')}\n\n`;
    whatsappMessage += `Please arrange the following stock:\n`;

    itemsToBuy.forEach((item, index) => {
      whatsappMessage += `${index + 1}. *${item.name}* - ${item.suggestedQty} ${item.unit} (Code: ${item.internalCode})\n`;
    });

    whatsappMessage += `\n*Total items:* ${itemsToBuy.length}\n`;
    whatsappMessage += `*Estimated value:* ${MoneyUtil.formatINR(forecast.summary.totalEstimatedRestockCost)}\n`;
    whatsappMessage += `\nPlease confirm availability and delivery schedule. Thank you!`;

    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

    return {
      shopName: shop?.name,
      itemsToBuy,
      summary: forecast.summary,
      settings: forecast.settings,
      whatsappMessage,
      whatsappShareUrl,
    };
  }
}
