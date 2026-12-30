import { expect, it, vi } from 'vitest';
import { whenDatabaseIsUp } from '../../src/shared/db.ts';

const failure = (code: string) => Object.assign(new Error(code), { code });
const quickly = { attempts: 3, delayMs: 1 };

it('waits for a database that is still starting', async () => {
  const connect = vi
    .fn()
    .mockRejectedValueOnce(failure('ECONNREFUSED'))
    .mockRejectedValueOnce(failure('ECONNREFUSED'))
    .mockResolvedValue('connected');

  await expect(whenDatabaseIsUp(connect, quickly)).resolves.toBe('connected');
});

it('gives up when the database never comes up', async () => {
  const connect = vi.fn().mockRejectedValue(failure('ECONNREFUSED'));

  await expect(whenDatabaseIsUp(connect, quickly)).rejects.toThrow('ECONNREFUSED');
  expect(connect).toHaveBeenCalledTimes(3);
});

it('does not retry a mistake such as a wrong password', async () => {
  const connect = vi.fn().mockRejectedValue(failure('ER_ACCESS_DENIED_ERROR'));

  await expect(whenDatabaseIsUp(connect, quickly)).rejects.toThrow('ER_ACCESS_DENIED_ERROR');
  expect(connect).toHaveBeenCalledTimes(1);
});
