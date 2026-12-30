import { describe, expect, it } from 'vitest';
import { priceOrder, type PricingInput } from '../../src/store/pricing.ts';

/** 10 units at 100.00 USD: a total cost of 1000.00, so 1% is 10.00. */
const base: PricingInput = {
  unitPrice: 100_00,
  quantity: 10,
  country: 'USA',
  shippingMode: 'Sea',
  packageType: 'Wood',
};

const amounts = (overrides: Partial<PricingInput>) =>
  Object.fromEntries(
    priceOrder({ ...base, ...overrides }).adjustments.map(({ code, amount }) => [code, amount]),
  );

describe('worked examples, calculated by hand', () => {
  it('small sea order to the USA', () => {
    // 1000 + 5% wood + 18% USA + 400 sea
    expect(priceOrder(base)).toMatchObject({ totalCost: 1000_00, total: 1630_00 });
  });

  it('large air order to India', () => {
    // 1001 × 19.99 = 20009.99; -20% 4002.00; +10% 2001.00; +19% 3801.90;
    // air 30030.00 - 15% 4504.50
    const price = priceOrder({
      unitPrice: 19_99,
      quantity: 1001,
      country: 'India',
      shippingMode: 'Air',
      packageType: 'Plastic',
    });
    expect(price.adjustments.map(({ code, amount }) => [code, amount])).toEqual([
      ['BULK_DISCOUNT', -4002_00],
      ['PLASTIC_PACKAGE', 2001_00],
      ['DESTINATION', 3801_90],
      ['AIR_SHIPPING', 30030_00],
      ['AIR_VOLUME_DISCOUNT', -4504_50],
    ]);
    expect(price.total).toBe(47336_39);
  });
});

describe('thresholds are exclusive', () => {
  it('gives the bulk discount above 100 units, not at 100', () => {
    expect(amounts({ quantity: 100 })).not.toHaveProperty('BULK_DISCOUNT');
    expect(amounts({ quantity: 101 })).toHaveProperty('BULK_DISCOUNT', -2020_00);
  });

  it('reduces the air charge above 1000 units, not at 1000', () => {
    const air = { shippingMode: 'Air' } as const;
    expect(amounts({ ...air, quantity: 1000 })).not.toHaveProperty('AIR_VOLUME_DISCOUNT');
    expect(amounts({ ...air, quantity: 1001 })).toHaveProperty('AIR_VOLUME_DISCOUNT', -4504_50);
  });
});

it.each([
  ['Wood', 'WOOD_PACKAGE', 50_00],
  ['Plastic', 'PLASTIC_PACKAGE', 100_00],
  ['Cardboard', 'CARDBOARD_PACKAGE', -10_00],
] as const)('adjusts for a %s package', (packageType, code, amount) => {
  expect(amounts({ packageType })).toHaveProperty(code, amount);
});

it.each([
  ['USA', 180_00],
  ['united states', 180_00],
  ['Bolivia', 130_00],
  [' india ', 190_00],
  ['Germany', 150_00],
  ['Indiana', 150_00],
])('charges for destination "%s"', (country, amount) => {
  expect(amounts({ country })).toHaveProperty('DESTINATION', amount);
});

it.each([
  ['Sea', 'SEA_SHIPPING', 400_00],
  ['Land', 'LAND_SHIPPING', 100_00],
  ['Air', 'AIR_SHIPPING', 300_00],
] as const)('charges for %s shipment', (shippingMode, code, amount) => {
  expect(amounts({ shippingMode })).toHaveProperty(code, amount);
});

it('takes percentages of the total cost, not of the discounted amount', () => {
  // 200 × 100 = 20000. Wood is 5% of 20000, not of the 16000 left after the discount.
  expect(amounts({ quantity: 200 })).toMatchObject({
    BULK_DISCOUNT: -4000_00,
    WOOD_PACKAGE: 1000_00,
    DESTINATION: 3600_00,
  });
});

it('rounds each line half up to the cent, so the lines add up to the total', () => {
  // 0.50: 5% is 2.5 cents and 15% is 7.5 cents.
  const price = priceOrder({ ...base, unitPrice: 50, quantity: 1, country: 'Peru' });
  expect(price.adjustments.map(({ amount }) => amount)).toEqual([3, 8, 400_00]);
  expect(price.total).toBe(50 + 3 + 8 + 400_00);
});
