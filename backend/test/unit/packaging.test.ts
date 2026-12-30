import { expect, it } from 'vitest';
import { choosePackaging } from '../../src/store/packaging.ts';

const POLYSTYRENE = ['PolystyreneBalls'];
const BUBBLE_WRAP = ['BubbleWrapBags'];
const SEA_PROTECTION = ['MoistureAbsorbingBeads', 'BubbleWrapBags'];

it.each([
  ['XLarge', 'Land', 'Wood', POLYSTYRENE],
  ['XLarge', 'Air', 'Wood', POLYSTYRENE],
  ['XLarge', 'Sea', 'Wood', SEA_PROTECTION],
  ['Large', 'Land', 'Wood', POLYSTYRENE],
  ['Large', 'Air', 'Wood', POLYSTYRENE],
  ['Large', 'Sea', 'Wood', SEA_PROTECTION],
  ['Medium', 'Land', 'Cardboard', POLYSTYRENE],
  ['Medium', 'Air', 'Cardboard', POLYSTYRENE],
  ['Medium', 'Sea', 'Cardboard', SEA_PROTECTION],
  ['Small', 'Land', 'Plastic', POLYSTYRENE],
  ['Small', 'Air', 'Plastic', BUBBLE_WRAP],
  ['Small', 'Sea', 'Plastic', SEA_PROTECTION],
  ['XSmall', 'Land', 'Plastic', POLYSTYRENE],
  ['XSmall', 'Air', 'Plastic', BUBBLE_WRAP],
  ['XSmall', 'Sea', 'Plastic', SEA_PROTECTION],
] as const)('packs %s by %s in %s with %j', (size, mode, packageType, protectionTypes) => {
  expect(choosePackaging(size, mode)).toEqual({ packageType, protectionTypes });
});
