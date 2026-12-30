import { setTimeout as sleep } from 'node:timers/promises';
import mysql, { type Pool } from 'mysql2/promise';
import type { DbConfig } from '../config.ts';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

export function createPool(db: DbConfig): Pool {
  return mysql.createPool({
    ...db,
    connectionLimit: 10,
    connectTimeout: 5_000,
    // MySQL 8 password login without TLS needs the server's public key. Fetching it
    // over the wire is only safe when the database is on this machine.
    allowPublicKeyRetrieval: LOOPBACK_HOSTS.has(db.host),
  });
}

export const mysqlErrorCode = (error: unknown): string | undefined =>
  error instanceof Error && 'code' in error ? String(error.code) : undefined;

const UNAVAILABLE = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR',
  'ER_SERVER_SHUTDOWN',
]);

export const isDatabaseUnavailable = (error: unknown): boolean =>
  UNAVAILABLE.has(mysqlErrorCode(error) ?? '');

/** Retries `operation` while the database is still starting. Other errors fail at once. */
export async function whenDatabaseIsUp<T>(
  operation: () => Promise<T>,
  { attempts = 30, delayMs = 1_000 } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= attempts || !isDatabaseUnavailable(error)) throw error;
      if (attempt === 1) console.log('Waiting for the database...');
      await sleep(delayMs);
    }
  }
}
