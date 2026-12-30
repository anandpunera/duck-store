import { describe, expect, it } from 'vitest';
import { redLarge, useTestApp } from './testApp.ts';

const { api, storedDucks } = useTestApp();

const order = { color: 'Red', size: 'Large', quantity: 10, country: 'USA', shippingMode: 'Sea' };

const stock = async (price: number, quantity: number) =>
  (await api.post('/api/ducks').send({ ...redLarge, price, quantity })).body.duck;
const placeOrder = (overrides = {}) => api.post('/api/orders').send({ ...order, ...overrides });

it('responds with packaging, an itemized breakdown and the total', async () => {
  await stock(19.99, 50);
  const response = await placeOrder();

  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    packageType: 'Wood',
    protectionTypes: ['MoistureAbsorbingBeads', 'BubbleWrapBags'],
    unitPrice: 19.99,
    quantity: 10,
    totalCost: 199.9,
    breakdown: [
      {
        code: 'WOOD_PACKAGE',
        description: '5% increment for wood package',
        type: 'increment',
        amount: 10,
      },
      {
        code: 'DESTINATION',
        description: '18% increment for destination USA',
        type: 'increment',
        amount: 35.98,
      },
      {
        code: 'SEA_SHIPPING',
        description: 'Flat charge for sea shipment',
        type: 'increment',
        amount: 400,
      },
    ],
    total: 645.88,
  });
});

describe('resolving the price', () => {
  it('uses the cheapest record that can supply the whole order', async () => {
    await stock(30, 100);
    await stock(20, 100);
    await stock(10, 9);
    expect((await placeOrder()).body.unitPrice).toBe(20);
  });

  it('ignores deleted ducks', async () => {
    const cheap = await stock(5, 100);
    await stock(20, 100);
    await api.delete(`/api/ducks/${cheap.id}`);
    expect((await placeOrder()).body.unitPrice).toBe(20);
  });

  it('reports a color and size the warehouse does not have', async () => {
    const response = await placeOrder();
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('DUCK_NOT_AVAILABLE');
  });

  it('reports insufficient stock, with the largest quantity that would work', async () => {
    await stock(10, 9);
    await stock(20, 4);
    const response = await placeOrder();
    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { largestAvailable: 9 },
    });
  });
});

it('prices an order without taking stock', async () => {
  await stock(20, 10);
  await placeOrder();
  expect((await storedDucks())[0]).toMatchObject({ quantity: 10 });
});

it.each([
  ['a price in the order', { price: 1 }],
  ['an unknown shipping mode', { shippingMode: 'Rail' }],
  ['a blank country', { country: '  ' }],
  ['a zero quantity', { quantity: 0 }],
])('rejects %s', async (_case, override) => {
  expect((await placeOrder(override)).status).toBe(400);
});
