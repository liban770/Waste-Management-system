import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

// Force test mode before any application module reads the environment.
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';

// Integration tests that need PostgreSQL only run when a real DATABASE_URL is configured.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://placeholder:placeholder@localhost:5432/placeholder';
  process.env.ECOTRACK_SKIP_DB_TESTS = 'true';
}
