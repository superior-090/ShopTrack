import dotenv from 'dotenv';
dotenv.config();

let databaseUrl = process.env.DATABASE_URL;

// Support reading password dynamically from TIDB_PASSWORD environment variable if provided
if (process.env.TIDB_PASSWORD) {
  const encodedPassword = encodeURIComponent(process.env.TIDB_PASSWORD);
  if (!databaseUrl) {
    databaseUrl = `mysql://3Ko4Qka3L17c6eu.root:${encodedPassword}@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/shoptrack_db?sslaccept=strict`;
  } else if (databaseUrl.includes('${TIDB_PASSWORD}')) {
    databaseUrl = databaseUrl.replace('${TIDB_PASSWORD}', encodedPassword);
  } else if (databaseUrl.includes('<PASSWORD>')) {
    databaseUrl = databaseUrl.replace('<PASSWORD>', encodedPassword);
  }
}

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not defined in server/.env');
}

// Ensure process.env.DATABASE_URL is populated for any child tools or Prisma internals
process.env.DATABASE_URL = databaseUrl;

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DATABASE_URL: databaseUrl,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'shoptrack_access_secret_change_in_production',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'shoptrack_refresh_secret_change_in_production',
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:5173',
  GOOGLE_CLIENT_ID:
    process.env.GOOGLE_CLIENT_ID ||
    '426231657780-j5c576c6u9aisg04cckk737a1vj3mi11.apps.googleusercontent.com',
};
