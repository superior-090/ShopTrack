import { Response, NextFunction } from 'express';
import { ForecastService } from '../services/forecast.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class ForecastController {
  static async getForecast(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const forecast = await ForecastService.getShopForecast(req.user!.shopId);
      res.json({ data: forecast, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getWhatToBuy(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await ForecastService.getWhatToBuy(req.user!.shopId);
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }
}
