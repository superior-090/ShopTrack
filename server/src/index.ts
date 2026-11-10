import app from './app';
import { ENV } from './config/env';
import prisma from './config/db';
import { initializeCronJobs } from './cron/scheduler';

async function bootstrap() {
  try {
    // Test DB connection
    await prisma.$connect();
    console.log('✔ Connected to MySQL Database successfully via Prisma');

    // Initialize node-cron
    initializeCronJobs();

    // Determine port: Render injects dynamic PORT (e.g. 10000), fallback to 5000 for local dev
    const PORT = Number(process.env.PORT) || 5000;

    // Start server (binding to 0.0.0.0 is required for Render/cloud container routing)
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`=================================================`);
      console.log(`🚀 ShopTrack Server running at http://0.0.0.0:${PORT}`);
      console.log(`🔗 API Base: http://localhost:${PORT}/api/v1`);
      console.log(`💓 Health check: http://localhost:${PORT}/ping`);
      console.log(`🛠️ Environment: ${ENV.NODE_ENV}`);
      console.log(`=================================================`);
    });
  } catch (error) {
    console.error('❌ Failed to start ShopTrack server:', error);
    process.exit(1);
  }
}

bootstrap();
