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

/** Totals worked out by hand from the exercise, not copied from the program's output. */
describe('totals to the cent, through the API', () => {
  it.each([
    // 20000 + 5% + 15% + 100 × 10; 100 units earn no bulk discount.
    ['XLarge', 200, 100, 'France', 'Land', 25_000],
    // 2018.99 - 403.80 - 20.19 + 262.47 + 101 × 30
    ['Medium', 19.99, 101, 'Bolivia', 'Air', 4_887.47],
    // 1000 - 200 + 100 + 180 + 30000; 1000 units earn no air reduction.
    ['Small', 1, 1000, 'USA', 'Air', 31_080],
    // 330.33 - 66.07 + 33.03 + 62.76 + 30030 - 4504.50
    ['XSmall', 0.33, 1001, 'India', 'Air', 25_885.55],
    // 199.90 + 10.00 + 37.98 + 400
    ['Large', 19.99, 10, 'India', 'Sea', 647.88],
  ])(
    '%s at %d × %d to %s by %s costs %d',
    async (size, price, quantity, country, shippingMode, total) => {
      await api.post('/api/ducks').send({ color: 'Red', size, price, quantity });
      const { body } = await placeOrder({ size, quantity, country, shippingMode });

      expect(body.total).toBe(total);
      const cents = (dollars: number) => Math.round(dollars * 100);
      const lines = body.breakdown.map(({ amount }: { amount: number }) => cents(amount));
      expect(lines.reduce((sum: number, line: number) => sum + line, cents(body.totalCost))).toBe(
        cents(total),
      );
    },
  );

  it('still calls a discount a discount when it rounds to nothing', async () => {
    await api.post('/api/ducks').send({ color: 'Red', size: 'Medium', price: 0.01, quantity: 1 });
    const { body } = await placeOrder({ size: 'Medium', quantity: 1 });

    expect(body.breakdown[0]).toMatchObject({
      code: 'CARDBOARD_PACKAGE',
      type: 'discount',
      amount: 0,
    });
  });
});

it('quotes a price that existed while the warehouse is being edited', async () => {
  const { id } = await stock(10, 1000);
  const quotes = Array.from({ length: 40 }, () => placeOrder());
  const edits = [20, 30, 10, 20].map((price) => api.patch(`/api/ducks/${id}`).send({ price }));
  const responses = await Promise.all(quotes);
  await Promise.all(edits);

  for (const { status, body } of responses) {
    expect(status).toBe(200);
    expect([10, 20, 30]).toContain(body.unitPrice);
    expect(body.totalCost).toBe(body.unitPrice * 10);
  }
});
