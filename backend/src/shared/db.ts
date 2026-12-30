import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';
import type { DbConfig } from '../config.ts';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

/**
 * Applied to every connection, so correctness does not depend on server configuration.
 * TRADITIONAL turns out-of-range values into errors; a lenient server would silently
 * clamp them and lose stock. The lock timeout replaces MySQL's default of 50 seconds.
 */
const SESSION_SETTINGS = `SET SESSION sql_mode = 'TRADITIONAL', innodb_lock_wait_timeout = 3`;

export function createPool(db: DbConfig): Pool {
  const pool = mysql.createPool({
    ...db,
    connectionLimit: 10,
    connectTimeout: 5_000,
    // MySQL 8 password login without TLS needs the server's public key. Fetching it
    // over the wire is only safe when the database is on this machine.
    allowPublicKeyRetrieval: LOOPBACK_HOSTS.has(db.host),
  });
  // Runs before anything else on a new connection: mysql2 queues commands in order.
  pool.on('connection', (connection) => void connection.query(SESSION_SETTINGS));
  return pool;
}

export async function migrate(pool: Pool): Promise<void> {
  await pool.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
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

/**
 * Runs `work` in a transaction. InnoDB may pick one of several concurrent writers
 * as a deadlock victim; its work was rolled back, so running it again is safe.
 */
export async function inTransaction<T>(
  pool: Pool,
  work: (connection: PoolConnection) => Promise<T>,
  attempts = 5,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(pool, work);
    } catch (error) {
      if (attempt >= attempts || mysqlErrorCode(error) !== 'ER_LOCK_DEADLOCK') throw error;
      await sleep(Math.random() * 20 * attempt);
    }
  }
}

async function runOnce<T>(
  pool: Pool,
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    connection.release();
    return result;
  } catch (error) {
    // Closing the connection rolls back, and works even if the connection is broken.
    connection.destroy();
    throw error;
  }
}

/** Another transaction kept a row locked for too long, or deadlock retries ran out. */
export const isLockContention = (error: unknown): boolean =>
  ['ER_LOCK_WAIT_TIMEOUT', 'ER_LOCK_DEADLOCK'].includes(mysqlErrorCode(error) ?? '');
