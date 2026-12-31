import { percentOf, toCents, type Cents } from '../shared/money.ts';
import type { PackageType, ShippingMode } from './packaging.ts';

export interface PricingInput {
  unitPrice: Cents;
  quantity: number;
  country: string;
  shippingMode: ShippingMode;
  packageType: PackageType;
}

export interface Adjustment {
  code: string;
  description: string;
  type: 'increment' | 'discount';
  /** Signed: increments are positive, discounts negative. Either can round to zero. */
  amount: Cents;
}

export interface Price {
  totalCost: Cents;
  adjustments: Adjustment[];
  total: Cents;
}

type PricedOrder = PricingInput & { totalCost: Cents };

/** A pricing rule contributes the adjustments that apply to an order, possibly none. */
type PricingRule = (order: PricedOrder) => Adjustment[];

const BULK_THRESHOLD = 100;
const AIR_REDUCTION_THRESHOLD = 1000;

const bulkDiscount: PricingRule = ({ quantity, totalCost }) =>
  quantity > BULK_THRESHOLD
    ? [
        {
          code: 'BULK_DISCOUNT',
          description: `20% discount for more than ${BULK_THRESHOLD} units`,
          type: 'discount',
          amount: -percentOf(totalCost, 20),
        },
      ]
    : [];

const PACKAGE_ADJUSTMENTS: Record<PackageType, (totalCost: Cents) => Adjustment> = {
  Wood: (totalCost) => ({
    code: 'WOOD_PACKAGE',
    description: '5% increment for wood package',
    type: 'increment',
    amount: percentOf(totalCost, 5),
  }),
  Plastic: (totalCost) => ({
    code: 'PLASTIC_PACKAGE',
    description: '10% increment for plastic package',
    type: 'increment',
    amount: percentOf(totalCost, 10),
  }),
  Cardboard: (totalCost) => ({
    code: 'CARDBOARD_PACKAGE',
    description: '1% discount for cardboard package',
    type: 'discount',
    amount: -percentOf(totalCost, 1),
  }),
};

const packageAdjustment: PricingRule = ({ packageType, totalCost }) => [
  PACKAGE_ADJUSTMENTS[packageType](totalCost),
];

interface Destination {
  name: string;
  percent: number;
  /** Lower-case spellings accepted for this country. */
  aliases: string[];
}

const DESTINATIONS: Destination[] = [
  { name: 'USA', percent: 18, aliases: ['usa', 'us', 'united states', 'united states of america'] },
  { name: 'Bolivia', percent: 13, aliases: ['bolivia', 'bo'] },
  { name: 'India', percent: 19, aliases: ['india', 'in'] },
];
const OTHER_DESTINATION_PERCENT = 15;

const destinationCharge: PricingRule = ({ country, totalCost }) => {
  const known = DESTINATIONS.find(({ aliases }) => aliases.includes(country.trim().toLowerCase()));
  const percent = known?.percent ?? OTHER_DESTINATION_PERCENT;
  return [
    {
      code: 'DESTINATION',
      description: `${percent}% increment for destination ${known?.name ?? country.trim()}`,
      type: 'increment',
      amount: percentOf(totalCost, percent),
    },
  ];
};

const SHIPPING_CHARGES: Record<ShippingMode, (quantity: number) => Adjustment[]> = {
  Sea: () => [
    {
      code: 'SEA_SHIPPING',
      description: 'Flat charge for sea shipment',
      type: 'increment',
      amount: toCents(400),
    },
  ],
  Land: (quantity) => [
    {
      code: 'LAND_SHIPPING',
      description: '10 USD per unit for land shipment',
      type: 'increment',
      amount: quantity * toCents(10),
    },
  ],
  Air: (quantity) => {
    const charge = quantity * toCents(30);
    const shipping: Adjustment = {
      code: 'AIR_SHIPPING',
      description: '30 USD per unit for air shipment',
      type: 'increment',
      amount: charge,
    };
    if (quantity <= AIR_REDUCTION_THRESHOLD) return [shipping];
    const reduction: Adjustment = {
      code: 'AIR_VOLUME_DISCOUNT',
      description: `15% off the air charge for more than ${AIR_REDUCTION_THRESHOLD} units`,
      type: 'discount',
      amount: -percentOf(charge, 15),
    };
    return [shipping, reduction];
  },
};

const shippingCharge: PricingRule = ({ shippingMode, quantity }) =>
  SHIPPING_CHARGES[shippingMode](quantity);

const PRICING_RULES: PricingRule[] = [
  bulkDiscount,
  packageAdjustment,
  destinationCharge,
  shippingCharge,
];

/**
 * Every percentage is taken of the total cost (quantity × price), as the rules are
 * worded, and never of a running total. The order of the rules is only the order in
 * which they are listed; it cannot change the result.
 */
export function priceOrder(input: PricingInput): Price {
  const totalCost = input.quantity * input.unitPrice;
  const adjustments = PRICING_RULES.flatMap((rule) => rule({ ...input, totalCost }));
  const total = adjustments.reduce((sum, { amount }) => sum + amount, totalCost);
  return { totalCost, adjustments, total };
}
