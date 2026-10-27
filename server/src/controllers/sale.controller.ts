import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { SaleService } from '../services/sale.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export const createSaleSchema = z.object({
  customerId: z.string().nullable().optional(),
  paymentType: z.enum(['CASH', 'UPI', 'CREDIT', 'PARTIAL']),
  amountPaid: z.number().min(0).optional(),
  idempotencyKey: z.string().optional(),
  items: z.array(
    z.object({
      itemId: z.string().min(1, 'Item ID is required'),
      qty: z.number().positive('Quantity must be greater than 0'),
      sellingRate: z.number().positive().optional(),
    })
  ).min(1, 'Sale must include at least one item'),
});

export class SaleController {
  static async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const sale = await SaleService.createSale(
        req.user!.shopId,
        req.user!.userId,
        req.body
      );
      res.status(201).json({ data: sale, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit, startDate, endDate, customerId, paymentType } = req.query;
      const result = await SaleService.listSales(req.user!.shopId, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        customerId: customerId as string,
        paymentType: paymentType as string,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const sale = await SaleService.getSaleById(req.user!.shopId, req.params.id);
      res.json({ data: sale, error: null });
    } catch (err) {
      next(err);
    }
  }
}
