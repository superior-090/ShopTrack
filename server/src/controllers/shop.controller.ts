import { Response, NextFunction } from 'express';
import { z } from 'zod';
import prisma from '../config/db';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.middleware';
import { AppError } from '../middleware/error.middleware';

export const updateShopSettingsSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  allowNegativeStock: z.boolean().optional(),
  daysUntilNextRestock: z.number().int().min(1).max(60).optional(),
  safetyBufferPct: z.number().int().min(0).max(100).optional(),
  whatsappTemplate: z.string().optional(),
});

export class ShopController {
  static async getSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const shop = await prisma.shop.findUnique({
        where: { id: req.user!.shopId },
      });

      if (!shop) {
        throw new AppError('Shop not found', 404, 'SHOP_NOT_FOUND');
      }

      res.json({
        data: {
          id: shop.id,
          name: shop.name,
          phone: shop.phone,
          address: shop.address,
          allowNegativeStock: shop.allow_negative_stock,
          daysUntilNextRestock: shop.days_until_next_restock,
          safetyBufferPct: shop.safety_buffer_pct,
          whatsappTemplate: shop.whatsapp_template,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }

  static async updateSettings(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const data = req.body;
      const updateData: any = {};

      if (data.name !== undefined) updateData.name = data.name;
      if (data.phone !== undefined) updateData.phone = data.phone;
      if (data.address !== undefined) updateData.address = data.address;
      if (data.allowNegativeStock !== undefined) updateData.allow_negative_stock = data.allowNegativeStock;
      if (data.daysUntilNextRestock !== undefined) updateData.days_until_next_restock = data.daysUntilNextRestock;
      if (data.safetyBufferPct !== undefined) updateData.safety_buffer_pct = data.safetyBufferPct;
      if (data.whatsappTemplate !== undefined) updateData.whatsapp_template = data.whatsappTemplate;

      const updated = await prisma.shop.update({
        where: { id: req.user!.shopId },
        data: updateData,
      });

      res.json({
        data: {
          id: updated.id,
          name: updated.name,
          phone: updated.phone,
          address: updated.address,
          allowNegativeStock: updated.allow_negative_stock,
          daysUntilNextRestock: updated.days_until_next_restock,
          safetyBufferPct: updated.safety_buffer_pct,
          whatsappTemplate: updated.whatsapp_template,
        },
        error: null,
      });
    } catch (err) {
      next(err);
    }
  }
}
