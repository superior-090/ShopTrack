import { Decimal } from 'decimal.js';
import prisma from '../config/db';
import { MoneyUtil } from '../utils/money';

export class DashboardService {
  /**
   * Get comprehensive dashboard metrics for a specific day and historical trend
   */
  static async getDailyMetrics(shopId: string, targetDateStr?: string) {
    const targetDate = targetDateStr ? new Date(targetDateStr) : new Date();
    
    // Start and end of target day
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // 1. Fetch sales for the target day
    const daySales = await prisma.sale.findMany({
      where: {
        shop_id: shopId,
        sold_at: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        items: true,
      },
      orderBy: { sold_at: 'asc' },
    });

    let todaySalesTotal = new Decimal(0);
    let todayProfitTotal = new Decimal(0);
    const paymentSplit: Record<string, { count: number; amount: Decimal }> = {
      CASH: { count: 0, amount: new Decimal(0) },
      UPI: { count: 0, amount: new Decimal(0) },
      CREDIT: { count: 0, amount: new Decimal(0) },
      PARTIAL: { count: 0, amount: new Decimal(0) },
    };

    // Initialize 24 hourly buckets (00:00 to 23:00)
    const hourlySales: Array<{ hour: string; sales: number; profit: number; bills: number }> = [];
    for (let h = 0; h < 24; h++) {
      const label = `${String(h).padStart(2, '0')}:00`;
      hourlySales.push({ hour: label, sales: 0, profit: 0, bills: 0 });
    }

    for (const sale of daySales) {
      const saleAmt = new Decimal(sale.total_amount);
      const profitAmt = new Decimal(sale.total_profit);

      todaySalesTotal = todaySalesTotal.plus(saleAmt);
      todayProfitTotal = todayProfitTotal.plus(profitAmt);

      // Payment split
      if (paymentSplit[sale.payment_type]) {
        paymentSplit[sale.payment_type].count += 1;
        paymentSplit[sale.payment_type].amount = paymentSplit[sale.payment_type].amount.plus(saleAmt);
      }

      // Hourly grouping
      const hour = new Date(sale.sold_at).getHours();
      hourlySales[hour].sales = MoneyUtil.toNumber(
        new Decimal(hourlySales[hour].sales).plus(saleAmt)
      );
      hourlySales[hour].profit = MoneyUtil.toNumber(
        new Decimal(hourlySales[hour].profit).plus(profitAmt)
      );
      hourlySales[hour].bills += 1;
    }

    // 2. Fetch 30-day historical trend
    const thirtyDaysAgo = new Date(startOfDay);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);

    const trendSales = await prisma.sale.findMany({
      where: {
        shop_id: shopId,
        sold_at: {
          gte: thirtyDaysAgo,
          lte: endOfDay,
        },
      },
      select: {
        total_amount: true,
        total_profit: true,
        sold_at: true,
      },
    });

    // Group trend sales by date (YYYY-MM-DD)
    const trendMap = new Map<string, { sales: Decimal; profit: Decimal; count: number }>();
    for (let d = 0; d < 30; d++) {
      const dt = new Date(thirtyDaysAgo);
      dt.setDate(dt.getDate() + d);
      const key = dt.toISOString().split('T')[0];
      trendMap.set(key, { sales: new Decimal(0), profit: new Decimal(0), count: 0 });
    }

    for (const s of trendSales) {
      const key = new Date(s.sold_at).toISOString().split('T')[0];
      const entry = trendMap.get(key);
      if (entry) {
        entry.sales = entry.sales.plus(new Decimal(s.total_amount));
        entry.profit = entry.profit.plus(new Decimal(s.total_profit));
        entry.count += 1;
      }
    }

    const thirtyDayTrend: Array<{ date: string; sales: number; profit: number; bills: number }> = [];
    trendMap.forEach((val, key) => {
      thirtyDayTrend.push({
        date: key,
        sales: MoneyUtil.toNumber(val.sales),
        profit: MoneyUtil.toNumber(val.profit),
        bills: val.count,
      });
    });

    const sevenDayTrend = thirtyDayTrend.slice(-7);

    // 3. Count Low stock items
    const allActiveItems = await prisma.item.findMany({
      where: { shop_id: shopId, is_active: true },
      select: { stock_qty: true, reorder_level: true },
    });

    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const item of allActiveItems) {
      const stock = MoneyUtil.toNumber(item.stock_qty);
      const reorder = MoneyUtil.toNumber(item.reorder_level);
      if (stock <= 0) {
        outOfStockCount++;
        lowStockCount++;
      } else if (stock <= reorder) {
        lowStockCount++;
      }
    }

    return {
      date: startOfDay.toISOString().split('T')[0],
      summary: {
        totalSales: MoneyUtil.toNumber(todaySalesTotal),
        totalProfit: MoneyUtil.toNumber(todayProfitTotal),
        profitMarginPct: todaySalesTotal.greaterThan(0)
          ? MoneyUtil.toNumber(todayProfitTotal.dividedBy(todaySalesTotal).times(100))
          : 0,
        billCount: daySales.length,
        averageBillValue: daySales.length > 0
          ? MoneyUtil.toNumber(todaySalesTotal.dividedBy(daySales.length))
          : 0,
        lowStockCount,
        outOfStockCount,
      },
      paymentSplit: Object.entries(paymentSplit).map(([type, data]) => ({
        type,
        count: data.count,
        amount: MoneyUtil.toNumber(data.amount),
      })),
      hourlySales,
      sevenDayTrend,
      thirtyDayTrend,
    };
  }
}
