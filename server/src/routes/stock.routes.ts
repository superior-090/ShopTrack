import { Router } from 'express';
import { StockController, addStockSchema, adjustStockSchema } from '../controllers/stock.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.post('/purchases', validateRequest({ body: addStockSchema }), StockController.addStock);
router.get('/purchases', StockController.listPurchases);
router.post('/adjustments', validateRequest({ body: adjustStockSchema }), StockController.adjustStock);
router.get('/adjustments', StockController.listAdjustments);

export default router;
