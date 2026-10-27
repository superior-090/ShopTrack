import { Router } from 'express';
import { SaleController, createSaleSchema } from '../controllers/sale.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.post('/', validateRequest({ body: createSaleSchema }), SaleController.create);
router.get('/', SaleController.list);
router.get('/:id', SaleController.getById);

export default router;
