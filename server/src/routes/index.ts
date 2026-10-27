import { Router } from 'express';
import authRoutes from './auth.routes';
import itemRoutes from './item.routes';
import saleRoutes from './sale.routes';
import stockRoutes from './stock.routes';
import customerRoutes from './customer.routes';
import dashboardRoutes from './dashboard.routes';
import forecastRoutes from './forecast.routes';
import reportRoutes from './report.routes';
import shopRoutes from './shop.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/items', itemRoutes);
router.use('/sales', saleRoutes);
router.use('/stock', stockRoutes);
router.use('/customers', customerRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/forecast', forecastRoutes);
router.use('/reports', reportRoutes);
router.use('/shop', shopRoutes);

// Health check endpoint
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'ShopTrack Backend API v1',
  });
});

export default router;
