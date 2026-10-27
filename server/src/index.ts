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

    // Start server
    app.listen(ENV.PORT, () => {
      console.log(`=================================================`);
      console.log(`🚀 ShopTrack Server running at http://localhost:${ENV.PORT}`);
      console.log(`🔗 API Base: http://localhost:${ENV.PORT}/api/v1`);
      console.log(`🛠️ Environment: ${ENV.NODE_ENV}`);
      console.log(`=================================================`);
    });
  } catch (error) {
    console.error('❌ Failed to start ShopTrack server:', error);
    process.exit(1);
  }
}

bootstrap();
