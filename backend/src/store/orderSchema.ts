import { z } from 'zod';
import { COLORS, SIZES } from '../../../shared/catalog.ts';
import { SHIPPING_MODES } from './packaging.ts';

/** With MAX_PRICE, keeps every intermediate amount in cents an exact JavaScript integer. */
const MAX_ORDER_QUANTITY = 1_000_000;

export const orderSchema = z.strictObject({
  color: z.enum(COLORS),
  size: z.enum(SIZES),
  quantity: z.int().min(1).max(MAX_ORDER_QUANTITY),
  country: z.string().trim().min(1).max(100),
  shippingMode: z.enum(SHIPPING_MODES),
});

export type Order = z.infer<typeof orderSchema>;
