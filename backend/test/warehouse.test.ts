import { describe, expect, it } from 'vitest';
import { redLarge, useTestApp } from './testApp.ts';

const { api, storedDucks } = useTestApp();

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
