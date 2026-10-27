import { Response, NextFunction } from 'express';
import { DashboardService } from '../services/dashboard.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class DashboardController {
  static async getDailyMetrics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const date = req.query.date as string | undefined;
      const metrics = await DashboardService.getDailyMetrics(req.user!.shopId, date);
      res.json({ data: metrics, error: null });
    } catch (err) {
      next(err);
    }
  }
}
