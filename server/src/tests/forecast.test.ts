import { describe, it, expect } from 'vitest';
import { ForecastEngine } from '../services/forecast.service';

describe('Forecasting & Reorder Engine', () => {
  it('calculates 7-day weighted average daily sales giving recent days 2x weight', () => {
    // 30 days total sales = 37 units
    // last 7 days sales = 14 units
    // older 23 days sales = 37 - 14 = 23 units
    // weighted sum = 14 * 2 + 23 * 1 = 28 + 23 = 51
    // effective days = 7 * 2 + 23 = 37
    // expected avg = 51 / 37 = 1.378
    const weightedAvg = ForecastEngine.calculateWeightedAvgDailySales(14, 37);
    expect(weightedAvg).toBe(1.378);
  });

  it('suggests correct reorder quantity based on lead time and safety buffer', () => {
    // avgDailySales = 2 units/day
    // daysUntilNextRestock = 7 days -> Lead time demand = 14 units
    // safetyBufferPct = 20% -> Safety buffer = 0.20 * 14 = 2.8 units
    // requiredStock = 14 + 2.8 = 16.8 units
    // currentStock = 5 units
    // needed = 16.8 - 5 = 11.8 units -> ceil is 12 units
    const { suggestedQty, safetyBuffer, leadTimeDemand } =
      ForecastEngine.calculateSuggestedReorderQty(2, 5, 7, 20);

    expect(leadTimeDemand).toBe(14);
    expect(safetyBuffer).toBe(2.8);
    expect(suggestedQty).toBe(12);
  });

  it('returns 0 suggested quantity when current stock is adequate', () => {
    // avgDailySales = 1 unit/day, 7 days lead time, 20% safety -> needed = 7 + 1.4 = 8.4
    // currentStock = 20 -> needed is negative, suggestedQty should be 0
    const { suggestedQty } = ForecastEngine.calculateSuggestedReorderQty(1, 20, 7, 20);
    expect(suggestedQty).toBe(0);
  });

  it('correctly categorizes velocity into FAST_MOVING and DEAD_STOCK', () => {
    expect(ForecastEngine.categorizeVelocity(100, 3.5, 1)).toBe('FAST_MOVING');
    expect(ForecastEngine.categorizeVelocity(0, 0, 35)).toBe('DEAD_STOCK');
    expect(ForecastEngine.categorizeVelocity(10, 0.3, 5)).toBe('SLOW_MOVING');
  });
});
