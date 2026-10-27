import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { ItemService } from '../services/item.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export const createItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  barcode: z.string().nullable().optional(),
  unit: z.string().default('PCS'),
  purchaseRate: z.number().min(0, 'Purchase rate cannot be negative'),
  sellingRate: z.number().min(0, 'Selling rate cannot be negative'),
  stockQty: z.number().default(0),
  reorderLevel: z.number().default(5),
});

export const updateItemSchema = z.object({
  name: z.string().optional(),
  barcode: z.string().nullable().optional(),
  unit: z.string().optional(),
  purchaseRate: z.number().min(0).optional(),
  sellingRate: z.number().min(0).optional(),
  reorderLevel: z.number().optional(),
  isActive: z.boolean().optional(),
});

export class ItemController {
  static async list(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { search, page, limit, onlyActive, lowStockOnly } = req.query;
      const result = await ItemService.listItems(req.user!.shopId, {
        search: search as string,
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 50,
        onlyActive: onlyActive !== 'false',
        lowStockOnly: lowStockOnly === 'true',
      });
      res.json({ data: result, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getByBarcode(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const barcode = req.params.barcode;
      const item = await ItemService.findByBarcode(req.user!.shopId, barcode);
      res.json({ data: item, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async getById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const item = await ItemService.getItemById(req.user!.shopId, req.params.id);
      res.json({ data: item, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const item = await ItemService.createItem(req.user!.shopId, req.body);
      res.status(201).json({ data: item, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const item = await ItemService.updateItem(req.user!.shopId, req.params.id, req.body);
      res.json({ data: item, error: null });
    } catch (err) {
      next(err);
    }
  }

  static async toggleActive(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const item = await ItemService.toggleActive(req.user!.shopId, req.params.id);
      res.json({ data: item, error: null });
    } catch (err) {
      next(err);
    }
  }
}
