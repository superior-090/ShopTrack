import { describe, it, expect } from 'vitest';
import { MoneyUtil } from '../utils/money';

describe('Profit Calculation Logic', () => {
  it('calculates line item profit accurately', () => {
    // Selling rate: 30.00, Cost rate: 24.50, Qty: 4
    // Profit = (30.00 - 24.50) * 4 = 5.50 * 4 = 22.00
    const profit = MoneyUtil.calculateLineProfit(30.00, 24.50, 4);
    expect(profit.toNumber()).toBe(22.00);
  });

  it('handles fractional quantities without floating-point precision issues', () => {
    // Selling rate: 110.00, Cost rate: 85.00, Qty: 2.5 KG
    // Profit = (110 - 85) * 2.5 = 25 * 2.5 = 62.50
    const profit = MoneyUtil.calculateLineProfit(110.00, 85.00, 2.5);
    expect(profit.toNumber()).toBe(62.50);
  });

  it('handles negative profit (discounted below cost)', () => {
    const profit = MoneyUtil.calculateLineProfit(20.00, 25.00, 2);
    expect(profit.toNumber()).toBe(-10.00);
  });
});
