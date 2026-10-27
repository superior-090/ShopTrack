import { Router } from 'express';
import { ShopController, updateShopSettingsSchema } from '../controllers/shop.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.get('/settings', ShopController.getSettings);
router.put(
  '/settings',
  requireRole(['OWNER']),
  validateRequest({ body: updateShopSettingsSchema }),
  ShopController.updateSettings
);

export default router;
