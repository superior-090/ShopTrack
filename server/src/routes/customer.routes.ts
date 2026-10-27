import { Router } from 'express';
import {
  CustomerController,
  createCustomerSchema,
  updateCustomerSchema,
  recordPaymentSchema,
} from '../controllers/customer.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.get('/', CustomerController.list);
router.post('/', validateRequest({ body: createCustomerSchema }), CustomerController.create);
router.put('/:id', validateRequest({ body: updateCustomerSchema }), CustomerController.update);
router.get('/:id/ledger', CustomerController.getLedger);
router.post('/:id/payments', validateRequest({ body: recordPaymentSchema }), CustomerController.recordPayment);
router.get('/:id/reminder', CustomerController.getWhatsAppReminder);

export default router;
