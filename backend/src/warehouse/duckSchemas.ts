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

/** Strict on purpose: sending color or size is an error, not something to ignore. */
export const duckChangesSchema = z
  .strictObject({
    price: price.optional(),
    quantity: z.int().min(0).max(MAX_STOCK).optional(),
    version: z.int().positive().optional(),
  })
  .refine((changes) => changes.price !== undefined || changes.quantity !== undefined, {
    message: 'Provide price, quantity, or both',
  });

export const duckIdSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,9}$/, 'Must be a positive integer')
    .transform(Number),
});

export const listQuerySchema = z.object({
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type NewDuck = z.infer<typeof newDuckSchema>;
export type DuckChanges = z.infer<typeof duckChangesSchema>;
export type SortOrder = z.infer<typeof listQuerySchema>['order'];
