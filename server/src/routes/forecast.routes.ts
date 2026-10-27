import { Router } from 'express';
import { ForecastController } from '../controllers/forecast.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.get('/items', ForecastController.getForecast);
router.get('/what-to-buy', ForecastController.getWhatToBuy);

export default router;
