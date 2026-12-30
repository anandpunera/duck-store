import { describe, expect, it } from 'vitest';
import { MAX_PRICE, MAX_STOCK } from '../../../shared/catalog.ts';
import { duckChangesSchema, newDuckSchema } from '../../src/warehouse/duckSchemas.ts';

const duck = { color: 'Red', size: 'Large', price: 19.99, quantity: 10 };
const accepts = (overrides: object) => newDuckSchema.safeParse({ ...duck, ...overrides }).success;

describe('price', () => {
  // 1.1, 4.35 and 1.15 are cent values that binary floats cannot represent exactly.
  it.each([0.01, 1.1, 1.15, 4.35, 19.99, 200, 999_999.99, MAX_PRICE])('accepts %d', (price) => {
    expect(accepts({ price })).toBe(true);
  });

  it.each([0, -1, 0.001, 0.009, 19.999, MAX_PRICE + 0.01, Number.NaN, Infinity])(
    'rejects %d',
    (price) => {
      expect(accepts({ price })).toBe(false);
    },
  );
});

describe('quantity', () => {
  it('must be at least 1 when adding, but may be edited to 0', () => {
    expect(accepts({ quantity: 0 })).toBe(false);
    expect(accepts({ quantity: 1 })).toBe(true);
    expect(duckChangesSchema.safeParse({ quantity: 0 }).success).toBe(true);
    expect(duckChangesSchema.safeParse({ quantity: -1 }).success).toBe(false);
  });

  it('cannot exceed what the stock column holds', () => {
    expect(accepts({ quantity: MAX_STOCK })).toBe(true);
    expect(accepts({ quantity: MAX_STOCK + 1 })).toBe(false);
  });
});

describe('changes to a duck', () => {
  it('need a price or a quantity; a version alone changes nothing', () => {
    expect(duckChangesSchema.safeParse({ price: 5 }).success).toBe(true);
    expect(duckChangesSchema.safeParse({ version: 1 }).success).toBe(false);
    expect(duckChangesSchema.safeParse({}).success).toBe(false);
  });
});
