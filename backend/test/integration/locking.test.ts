import { expect, it, vi } from 'vitest';
import { redLarge, useTestApp } from './testApp.ts';

const { api, pool, storedDucks } = useTestApp();

it('answers 503 instead of hanging while another transaction holds the row', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  await api.post('/api/ducks').send(redLarge);
  const blocker = await pool.getConnection();
  await blocker.beginTransaction();
  await blocker.query('SELECT * FROM ducks FOR UPDATE');

  const blocked = await api.post('/api/ducks').send(redLarge);
  await blocker.rollback();
  blocker.release();

  expect(blocked.status).toBe(503);
  expect(blocked.body.error.code).toBe('BUSY');
  expect(await storedDucks()).toMatchObject([{ quantity: 10 }]);
  expect((await api.post('/api/ducks').send(redLarge)).status).toBe(200);
  logged.mockRestore();
}, 10_000);
