import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');

function port(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a valid port number`);
  }
  return value;
}

export const config = {
  port: port('PORT', 3000),
  db: {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: port('DB_PORT', 3307),
    user: process.env.DB_USER ?? 'duck',
    password: process.env.DB_PASSWORD ?? 'duck',
    database: process.env.DB_NAME ?? 'duck_store',
  },
};

export type DbConfig = typeof config.db;
