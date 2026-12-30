import type { Pool, PoolConnection } from 'mysql2/promise';
import { expect, it, vi } from 'vitest';
import { inTransaction } from '../../src/shared/db.ts';

const failure = (code: string) => Object.assign(new Error(code), { code });

/** Real deadlocks cannot be produced on demand, so this stands in for the pool. */
function fakePool() {
  const connection = {
    beginTransaction: vi.fn(),
    commit: vi.fn(),
    release: vi.fn(),
    destroy: vi.fn(),
  };
  const pool = { getConnection: async () => connection as unknown as PoolConnection };
  return { connection, pool: pool as unknown as Pool };
}

it('runs the work again after a deadlock and commits once', async () => {
  const { connection, pool } = fakePool();
  const work = vi
    .fn()
    .mockRejectedValueOnce(failure('ER_LOCK_DEADLOCK'))
    .mockResolvedValue('saved');

  await expect(inTransaction(pool, work)).resolves.toBe('saved');

  expect(work).toHaveBeenCalledTimes(2);
  expect(connection.commit).toHaveBeenCalledTimes(1);
  expect(connection.destroy).toHaveBeenCalledTimes(1);
});

it('gives up after the allowed number of attempts', async () => {
  const { connection, pool } = fakePool();
  const work = vi.fn().mockRejectedValue(failure('ER_LOCK_DEADLOCK'));

  await expect(inTransaction(pool, work, 3)).rejects.toThrow('ER_LOCK_DEADLOCK');

  expect(work).toHaveBeenCalledTimes(3);
  expect(connection.commit).not.toHaveBeenCalled();
});

it('does not repeat work that failed for any other reason', async () => {
  const { connection, pool } = fakePool();
  const work = vi.fn().mockRejectedValue(failure('ER_DUP_ENTRY'));

  await expect(inTransaction(pool, work)).rejects.toThrow('ER_DUP_ENTRY');

  expect(work).toHaveBeenCalledTimes(1);
  expect(connection.commit).not.toHaveBeenCalled();
});
