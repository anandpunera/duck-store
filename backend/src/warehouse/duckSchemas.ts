import { z } from 'zod';
import { COLORS, MAX_PRICE, MAX_STOCK, SIZES } from '../../../shared/catalog.ts';

const price = z
  .number()
  .positive()
  .max(MAX_PRICE)
  .refine((value) => Number(value.toFixed(2)) === value, 'Must have at most 2 decimal places');

export const newDuckSchema = z.strictObject({
  color: z.enum(COLORS),
  size: z.enum(SIZES),
  price,
  quantity: z.int().min(1).max(MAX_STOCK),
});

export const listQuerySchema = z.object({
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type NewDuck = z.infer<typeof newDuckSchema>;
export type SortOrder = z.infer<typeof listQuerySchema>['order'];
