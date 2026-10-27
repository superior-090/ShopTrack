import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { StockService } from '../services/stock.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export const addStockSchema = z.object({
  itemId: z.string().optional(),
  barcode: z.string().optional(),
  name: z.string().optional(),
  unit: z.string().optional(),
  qty: z.number().positive('Quantity must be greater than 0'),
  purchaseRate: z.number().min(0, 'Purchase rate cannot be negative'),
  sellingRate: z.number().min(0).optional(),
  supplierName: z.string().optional(),
  notes: z.string().optional(),
  reorderLevel: z.number().optional(),
});

export const adjustStockSchema = z.object({
  itemId: z.string().min(1, 'Item ID is required'),
  newQty: z.number().min(0, 'New quantity cannot be negative'),
  reason: z.string().min(2, 'Adjustment reason is required'),
});

export class StockController {
  static async addStock(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await StockService.addStock(req.user!.shopId, req.body);
      res.status(201).json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async adjustStock(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await StockService.adjustStock(
        req.user!.shopId,
        req.user!.userId,
        req.body
      );
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async listPurchases(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit, itemId } = req.query;
      const result = await StockService.listPurchases(req.user!.shopId, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        itemId: itemId as string,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async listAdjustments(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit, itemId } = req.query;
      const result = await StockService.listAdjustments(req.user!.shopId, {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
        itemId: itemId as string,
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }
}
