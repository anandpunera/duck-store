import { once } from 'node:events';
import net from 'node:net';
import type { RowDataPacket } from 'mysql2/promise';
import supertest from 'supertest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.ts';
import { config } from '../../src/config.ts';
import { createPool } from '../../src/shared/db.ts';
import { redLarge, useTestApp } from './testApp.ts';

const { api, pool, storedDucks } = useTestApp();

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const add = () => api.post('/api/ducks').send({ ...redLarge, quantity: 1 });

async function secondsTaken(work: () => Promise<unknown>) {
  const start = performance.now();
  await work();
  return (performance.now() - start) / 1000;
}

it('keeps every request bounded while many writers wait for one locked row', async () => {
  await add();
  const blocker = await pool.getConnection();
  await blocker.beginTransaction();
  await blocker.query('SELECT * FROM ducks FOR UPDATE');

  // Far more writers than the pool has connections, plus a reader that needs no lock.
  const statuses: number[] = [];
  const seconds = await secondsTaken(async () => {
    const writers = Array.from({ length: 40 }, () => add());
    const responses = await Promise.all([...writers, api.get('/api/ducks')]);
    statuses.push(...responses.slice(0, 40).map(({ status }) => status));
  });
  await blocker.rollback();
  blocker.release();

  expect(new Set(statuses)).toEqual(new Set([503]));
  expect(seconds).toBeLessThan(8);
  expect((await add()).status).toBe(200);
  expect(await storedDucks()).toMatchObject([{ quantity: 2 }]);
}, 30_000);

it('answers 503 when the database stops responding, and recovers when it returns', async () => {
  const link = await openDatabaseLink();
  const linkedPool = createPool({ ...config.db, host: '127.0.0.1', port: link.port });
  const linkedApi = supertest(createApp(linkedPool));
  expect((await linkedApi.get('/api/health')).status).toBe(200);

  link.freeze();
  const seconds = await secondsTaken(async () => {
    const response = await linkedApi.get('/api/ducks');
    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('DATABASE_UNAVAILABLE');
  });
  link.thaw();

  expect(seconds).toBeLessThan(8);
  expect((await linkedApi.get('/api/ducks')).status).toBe(200);
  await linkedPool.end();
  link.close();
}, 30_000);

it('counts every accepted add exactly once when connections are cut mid-flight', async () => {
  await add();
  const requests = Array.from({ length: 150 }, () => add());
  const [own] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM information_schema.processlist WHERE db = DATABASE() AND id <> CONNECTION_ID()',
  );
  await Promise.all(own.map(({ id }) => pool.query('KILL ?', [id]).catch(() => {})));
  const responses = await Promise.all(requests);

  const accepted = responses.filter(({ status }) => status === 200).length;
  expect(responses.every(({ status }) => status === 200 || status === 503)).toBe(true);
  expect(await storedDucks()).toMatchObject([{ quantity: 1 + accepted }]);
  expect((await add()).status).toBe(200);
});

/** A TCP relay to the real database that can go silent, as a hung host or network would. */
async function openDatabaseLink() {
  const sockets = new Set<net.Socket>();
  let frozen = false;
  const relay = net.createServer((client) => {
    const upstream = net.connect(config.db.port, config.db.host);
    for (const [from, to] of [
      [client, upstream],
      [upstream, client],
    ] as const) {
      sockets.add(from);
      from.on('data', (data) => {
        if (!frozen) to.write(data);
      });
      from.on('error', () => {});
      from.on('close', () => to.destroy());
    }
  });
  relay.listen(0, '127.0.0.1');
  await once(relay, 'listening');
  return {
    port: (relay.address() as net.AddressInfo).port,
    freeze: () => void (frozen = true),
    thaw: () => void (frozen = false),
    close() {
      sockets.forEach((socket) => socket.destroy());
      relay.close();
    },
  };
}
