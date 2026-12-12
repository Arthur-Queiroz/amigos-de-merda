import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  port: Number(process.env.PORT ?? 8080),
  host: process.env.HOST ?? '0.0.0.0',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databasePath:
    process.env.DATABASE_PATH ??
    path.resolve(__dirname, '../../../data/amigos.db'),
  adminUsername: process.env.ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'admin123',
  adminUsersRaw: process.env.ADMIN_USERS ?? '',
  sessionSecret:
    process.env.SESSION_SECRET ?? 'dev-secret-change-in-production-amigos',
  webDistDir:
    process.env.WEB_DIST_DIR ??
    path.resolve(__dirname, '../../web/dist'),
};
