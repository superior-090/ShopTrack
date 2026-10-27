import { Decimal } from 'decimal.js';

// Configure Decimal.js precision for financial calculations
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export class MoneyUtil {
  /**
   * Convert number or string to Decimal with 2 decimal places
   */
  static toDecimal(val: number | string | Decimal): Decimal {
    return new Decimal(val).toDecimalPlaces(2);
  }

  /**
   * Convert to fixed 2-decimal string for MySQL / Prisma
   */
  static toFixed(val: number | string | Decimal): string {
    return new Decimal(val).toFixed(2);
  }

  /**
   * Convert to standard number (rounded to 2 decimal places)
   */
  static toNumber(val: number | string | Decimal | null | undefined): number {
    if (val === null || val === undefined) return 0;
    return new Decimal(val).toDecimalPlaces(2).toNumber();
  }

  /**
   * Calculate profit per line item: (selling_rate - cost_rate_at_sale) * qty
   */
  static calculateLineProfit(
    sellingRate: number | string | Decimal,
    costRate: number | string | Decimal,
    qty: number | string | Decimal
  ): Decimal {
    const s = new Decimal(sellingRate);
    const c = new Decimal(costRate);
    const q = new Decimal(qty);
    return s.minus(c).times(q).toDecimalPlaces(2);
  }

  /**
   * Calculate new weighted average cost:
   * (old_qty * old_avg + new_qty * new_rate) / (old_qty + new_qty)
   */
  static calculateWeightedAverageCost(
    oldQty: number | string | Decimal,
    oldAvgRate: number | string | Decimal,
    newQty: number | string | Decimal,
    newRate: number | string | Decimal
  ): Decimal {
    const oQ = new Decimal(oldQty);
    const oA = new Decimal(oldAvgRate);
    const nQ = new Decimal(newQty);
    const nR = new Decimal(newRate);

    // If current stock is <= 0, new rate becomes the new average rate directly
    if (oQ.lessThanOrEqualTo(0)) {
      return nR.toDecimalPlaces(2);
    }

    const totalQty = oQ.plus(nQ);
    if (totalQty.lessThanOrEqualTo(0)) {
      return nR.toDecimalPlaces(2);
    }

    const totalValue = oQ.times(oA).plus(nQ.times(nR));
    return totalValue.dividedBy(totalQty).toDecimalPlaces(2);
  }

  /**
   * Format amount into Indian Rupee format (e.g. ₹1,23,456.75)
   */
  static formatINR(val: number | string | Decimal): string {
    const num = typeof val === 'number' ? val : Number(val);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
    }).format(num);
  }
}
