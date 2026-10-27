import { describe, it, expect } from 'vitest';
import { MoneyUtil } from '../utils/money';

describe('Weighted Average Cost Calculation', () => {
  it('correctly calculates new average cost when stock is added', () => {
    // Old stock: 10 units @ ₹100 = ₹1,000
    // Inward stock: 20 units @ ₹130 = ₹2,600
    // Total stock: 30 units, Total value = ₹3,600
    // Expected avg = 3,600 / 30 = ₹120.00
    const newAvg = MoneyUtil.calculateWeightedAverageCost(10, 100, 20, 130);
    expect(newAvg.toNumber()).toBe(120.00);
  });

  it('sets new purchase rate directly if old stock was 0 or negative', () => {
    const newAvg = MoneyUtil.calculateWeightedAverageCost(0, 50, 10, 65);
    expect(newAvg.toNumber()).toBe(65.00);
  });

  it('handles real world decimal rates and quantities', () => {
    // Old: 45 units @ ₹24.50 = ₹1102.50
    // New: 50 units @ ₹26.00 = ₹1300.00
    // Total: 95 units, value = 2402.50
    // Expected avg = 2402.50 / 95 = 25.28947... -> 25.29
    const newAvg = MoneyUtil.calculateWeightedAverageCost(45, 24.50, 50, 26.00);
    expect(newAvg.toNumber()).toBe(25.29);
  });
});
