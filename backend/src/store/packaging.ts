import type { Size } from '../../../shared/catalog.ts';

export const SHIPPING_MODES = ['Land', 'Air', 'Sea'] as const;
export type ShippingMode = (typeof SHIPPING_MODES)[number];

export type PackageType = 'Wood' | 'Cardboard' | 'Plastic';
export type ProtectionType = 'PolystyreneBalls' | 'BubbleWrapBags' | 'MoistureAbsorbingBeads';

export interface Packaging {
  packageType: PackageType;
  protectionTypes: ProtectionType[];
}

const PACKAGE_BY_SIZE: Record<Size, PackageType> = {
  XLarge: 'Wood',
  Large: 'Wood',
  Medium: 'Cardboard',
  Small: 'Plastic',
  XSmall: 'Plastic',
};

type ProtectionStrategy = (packageType: PackageType) => ProtectionType[];

/** One strategy per shipping mode. Being a Record, a new mode will not compile without one. */
const PROTECTION_BY_SHIPPING_MODE: Record<ShippingMode, ProtectionStrategy> = {
  Land: () => ['PolystyreneBalls'],
  Air: (packageType) => (packageType === 'Plastic' ? ['BubbleWrapBags'] : ['PolystyreneBalls']),
  Sea: () => ['MoistureAbsorbingBeads', 'BubbleWrapBags'],
};

export function choosePackaging(size: Size, shippingMode: ShippingMode): Packaging {
  const packageType = PACKAGE_BY_SIZE[size];
  return { packageType, protectionTypes: PROTECTION_BY_SHIPPING_MODE[shippingMode](packageType) };
}
