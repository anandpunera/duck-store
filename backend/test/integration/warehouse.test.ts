import type { RowDataPacket } from 'mysql2/promise';
import { describe, expect, it } from 'vitest';
import { MAX_STOCK } from '../../../shared/catalog.ts';
import { redLarge, useTestApp } from './testApp.ts';

const { api, pool, storedDucks } = useTestApp();

const add = async (overrides = {}) =>
  (await api.post('/api/ducks').send({ ...redLarge, ...overrides })).body.duck;

describe('adding ducks', () => {
  it('creates a duck', async () => {
    const response = await api.post('/api/ducks').send(redLarge);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ duck: { id: 1, version: 1, ...redLarge }, merged: false });
  });

  it('merges into the existing record when color, size and price match', async () => {
    const original = await add();
    const response = await api.post('/api/ducks').send({ ...redLarge, quantity: 5 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ merged: true, duck: { id: original.id, quantity: 15 } });
    expect(await storedDucks()).toHaveLength(1);
  });

  it.each([{ color: 'Green' }, { size: 'Small' }, { price: 20 }])(
    'keeps a separate record when %o differs',
    async (difference) => {
      await add();
      await add(difference);
      expect(await storedDucks()).toHaveLength(2);
    },
  );

  it('does not revive a deleted duck', async () => {
    const deleted = await add();
    await api.delete(`/api/ducks/${deleted.id}`);
    const fresh = await add({ quantity: 3 });

    expect(fresh.id).not.toBe(deleted.id);
    expect(fresh.quantity).toBe(3);
  });

  it('holds the merge rule under simultaneous requests', async () => {
    const responses = await Promise.all(
      Array.from({ length: 100 }, () => api.post('/api/ducks').send({ ...redLarge, quantity: 1 })),
    );

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(99);
    const rows = await storedDucks();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ quantity: 100 });
  });

  it('makes MySQL strict on every connection, whatever the server default', async () => {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT @@SESSION.sql_mode AS mode');
    expect(rows[0]?.mode).toContain('STRICT_ALL_TABLES');
  });

  it('refuses a merge that would overflow the stock column, leaving stock unchanged', async () => {
    await add({ quantity: MAX_STOCK });
    const response = await api.post('/api/ducks').send({ ...redLarge, quantity: 1 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('STOCK_LIMIT_EXCEEDED');
    expect((await storedDucks())[0]).toMatchObject({ quantity: MAX_STOCK });
  });

  it.each([
    ['unknown color', { color: 'Blue' }],
    ['unknown size', { size: 'Tiny' }],
    ['zero price', { price: 0 }],
    ['fraction of a cent', { price: 1.005 }],
    ['price as text', { price: '19.99' }],
    ['zero quantity', { quantity: 0 }],
    ['fractional quantity', { quantity: 1.5 }],
    ['missing quantity', { quantity: undefined }],
    ['unknown field', { deleted: true }],
  ])('rejects %s', async (_case, override) => {
    const response = await api.post('/api/ducks').send({ ...redLarge, ...override });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(await storedDucks()).toHaveLength(0);
  });
});

describe('listing ducks', () => {
  it('sorts by quantity, highest first unless asked otherwise', async () => {
    await add({ price: 1, quantity: 5 });
    await add({ price: 2, quantity: 50 });
    await add({ price: 3, quantity: 20 });
    const quantities = async (path: string) =>
      (await api.get(path)).body.map((duck: { quantity: number }) => duck.quantity);

    expect(await quantities('/api/ducks')).toEqual([50, 20, 5]);
    expect(await quantities('/api/ducks?order=asc')).toEqual([5, 20, 50]);
  });
});

describe('editing ducks', () => {
  it('changes price and quantity', async () => {
    const { id } = await add();
    const response = await api.patch(`/api/ducks/${id}`).send({ price: 25.5, quantity: 0 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id,
      color: 'Red',
      size: 'Large',
      price: 25.5,
      quantity: 0,
    });
  });

  it.each([{ color: 'Green' }, { size: 'Small' }])('rejects a change of %o', async (change) => {
    const { id } = await add();
    const response = await api.patch(`/api/ducks/${id}`).send({ quantity: 1, ...change });

    expect(response.status).toBe(400);
    expect((await storedDucks())[0]).toMatchObject({ color: 'Red', size: 'Large', quantity: 10 });
  });

  it('refuses a price that would duplicate another active duck', async () => {
    await add({ price: 10 });
    const { id } = await add({ price: 20 });
    const response = await api.patch(`/api/ducks/${id}`).send({ price: 10 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DUCK_ALREADY_EXISTS');
  });

  it('does not overwrite stock that was added after the form was opened', async () => {
    const opened = await add();
    await add({ quantity: 5 });
    const response = await api
      .patch(`/api/ducks/${opened.id}`)
      .send({ quantity: 9, version: opened.version });

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({
      code: 'DUCK_CHANGED',
      details: { current: { quantity: 15 } },
    });
    expect((await storedDucks())[0]).toMatchObject({ quantity: 15 });
  });

  it('lets only one of several simultaneous edits of the same version win', async () => {
    const { id, version } = await add();
    const responses = await Promise.all(
      Array.from({ length: 10 }, (_, quantity) =>
        api.patch(`/api/ducks/${id}`).send({ quantity, version }),
      ),
    );
    expect(responses.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(responses.filter(({ status }) => status === 409)).toHaveLength(9);
  });
});

describe('simultaneous adds, edits and deletes', () => {
  it('never leave two active ducks with the same color, size and price', async () => {
    const ids = await Promise.all([1, 2, 3].map(async (price) => (await add({ price })).id));

    const responses = await Promise.all(
      Array.from({ length: 90 }, (_, i) => {
        const id = ids[i % 3];
        const price = 1 + (i % 4);
        if (i % 9 === 0) return api.delete(`/api/ducks/${id}`);
        if (i % 2 === 0) return api.patch(`/api/ducks/${id}`).send({ price });
        return api.post('/api/ducks').send({ ...redLarge, price });
      }),
    );

    expect(responses.filter(({ status }) => status >= 500)).toHaveLength(0);
    const activePrices = (await storedDucks())
      .filter(({ deleted }) => !deleted)
      .map(({ price }) => price);
    expect(new Set(activePrices).size).toBe(activePrices.length);
  });
});

describe('deleting ducks', () => {
  it('hides the duck but keeps its record', async () => {
    const { id } = await add();

    expect((await api.delete(`/api/ducks/${id}`)).status).toBe(204);
    expect((await api.get('/api/ducks')).body).toEqual([]);
    expect(await storedDucks()).toMatchObject([{ id, deleted: 1, quantity: 10 }]);
  });

  it('allows the same duck to be added and deleted repeatedly', async () => {
    for (let round = 0; round < 3; round++) {
      const { id } = await add();
      expect((await api.delete(`/api/ducks/${id}`)).status).toBe(204);
    }
    expect(await storedDucks()).toHaveLength(3);
  });

  it('treats a deleted duck as missing', async () => {
    const { id } = await add();
    await api.delete(`/api/ducks/${id}`);

    expect((await api.delete(`/api/ducks/${id}`)).status).toBe(404);
    expect((await api.patch(`/api/ducks/${id}`).send({ quantity: 1 })).status).toBe(404);
  });

  it('rejects an id that is not a positive integer', async () => {
    expect((await api.delete('/api/ducks/abc')).status).toBe(400);
  });
});
