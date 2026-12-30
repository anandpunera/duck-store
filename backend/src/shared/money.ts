/**
 * Money is held as integer US cents. Every sum is therefore exact, and rounding
 * happens in one place only: when a percentage is taken.
 */
export type Cents = number;

export const toCents = (dollars: number): Cents => Math.round(dollars * 100);

export const toDollars = (cents: Cents): number => cents / 100;

/** A whole-number percentage of an amount, rounded half up to the cent. */
export const percentOf = (cents: Cents, percent: number): Cents =>
  Math.floor((cents * percent + 50) / 100);
