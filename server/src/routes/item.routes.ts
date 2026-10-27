import { Router } from 'express';
import { ItemController, createItemSchema, updateItemSchema } from '../controllers/item.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.get('/', ItemController.list);
router.get('/barcode/:barcode', ItemController.getByBarcode);
router.get('/:id', ItemController.getById);
router.post('/', validateRequest({ body: createItemSchema }), ItemController.create);
router.put('/:id', validateRequest({ body: updateItemSchema }), ItemController.update);
router.patch('/:id/toggle-active', ItemController.toggleActive);

export default router;
