import type { RowDataPacket } from 'mysql2/promise';
import supertest from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createApp } from '../../src/app.ts';
import { config } from '../../src/config.ts';
import { createPool, migrate } from '../../src/shared/db.ts';

/** Runs the real app against the real test database, emptied before each test. */
export function useTestApp() {
  const pool = createPool(config.db);
  const server = createApp(pool).listen(0);

  beforeAll(() => migrate(pool));
  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE ducks');
  });
  afterAll(async () => {
    server.close();
    await pool.end();
  });

  return {
    api: supertest(server),
    pool,
    async storedDucks() {
      const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM ducks ORDER BY id');
      return rows;
    },
  };
}

export const redLarge = { color: 'Red', size: 'Large', price: 19.99, quantity: 10 };
