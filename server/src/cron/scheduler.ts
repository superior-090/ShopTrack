import cron from 'node-cron';
import prisma from '../config/db';

export function initializeCronJobs() {
  // Run daily at midnight to log low-stock counts and check health
  cron.schedule('0 0 * * *', async () => {
    console.log('[Cron Job] Running daily inventory and dues check...');
    try {
      const shops = await prisma.shop.findMany({ select: { id: true, name: true } });
      for (const shop of shops) {
        const lowStockItems = await prisma.item.count({
          where: {
            shop_id: shop.id,
            is_active: true,
            stock_qty: { lte: prisma.item.fields.reorder_level },
          },
        });
        if (lowStockItems > 0) {
          console.log(`[Cron Job] Shop "${shop.name}" has ${lowStockItems} items below reorder level.`);
        }
      }
    } catch (err) {
      console.error('[Cron Job Error]', err);
    }
  });

  console.log('[Cron Job] Initialized daily cron schedulers.');
}
