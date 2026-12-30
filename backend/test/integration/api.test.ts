import supertest from 'supertest';
import { expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.ts';
import { config } from '../../src/config.ts';
import { createPool } from '../../src/shared/db.ts';
import { useTestApp } from './testApp.ts';

const { api } = useTestApp();

it('reports healthy when the database answers', async () => {
  const response = await api.get('/api/health');
  expect(response.status).toBe(200);
});

it('answers 503 when the database is unreachable', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
  const pool = createPool({ ...config.db, port: 1 });

  const response = await supertest(createApp(pool)).get('/api/health');

  expect(response.status).toBe(503);
  expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
  await pool.end();
  logged.mockRestore();
});

it('answers unknown routes in the common error format', async () => {
  const response = await api.get('/api/geese');
  expect(response.status).toBe(404);
  expect(response.body).toEqual({
    error: { code: 'ROUTE_NOT_FOUND', message: 'No route for GET /api/geese' },
  });
});

it('answers malformed JSON with 400', async () => {
  const response = await api
    .post('/api/health')
    .set('Content-Type', 'application/json')
    .send('{"broken"');
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('BAD_REQUEST');
});
