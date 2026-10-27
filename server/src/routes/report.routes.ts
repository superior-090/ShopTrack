import { Router } from 'express';
import { ReportController } from '../controllers/report.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/top-selling', ReportController.getTopSelling);
router.get('/most-purchased', ReportController.getMostPurchased);
router.get('/export/sales-csv', ReportController.exportSalesCSV);
router.get('/export/inventory-csv', ReportController.exportInventoryCSV);
router.get('/export/customers-csv', ReportController.exportCustomersCSV);

export default router;
