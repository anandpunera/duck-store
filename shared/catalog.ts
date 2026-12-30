/** Domain vocabulary used by both the API and the UI. */
export const COLORS = ['Red', 'Green', 'Yellow', 'Black'] as const;
export const SIZES = ['XLarge', 'Large', 'Medium', 'Small', 'XSmall'] as const;

export type Color = (typeof COLORS)[number];
export type Size = (typeof SIZES)[number];

export const MAX_PRICE = 1_000_000;
/** Upper bound of the MySQL INT column that holds stock. */
export const MAX_STOCK = 2_147_483_647;

/** A duck as the API returns it. */
export interface Duck {
  id: number;
  color: Color;
  size: Size;
  /** Unit price in USD. */
  price: number;
  quantity: number;
  version: number;
}
