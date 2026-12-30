import type { Color, Duck, Size } from '../../../shared/catalog.ts';
import { conflict, notFound } from '../shared/errors.ts';
import { toCents, toDollars } from '../shared/money.ts';
import type { Order } from './orderSchema.ts';
import { choosePackaging } from './packaging.ts';
import { priceOrder, type Adjustment } from './pricing.ts';

/** The only thing the store needs from the warehouse. */
export interface DuckCatalog {
  /** Active ducks of one color and size, cheapest first. */
  findByVariant(color: Color, size: Size): Promise<Duck[]>;
}

export class OrderService {
  constructor(private readonly catalog: DuckCatalog) {}

  async quote(order: Order) {
    const duck = await this.chooseDuck(order);
    const packaging = choosePackaging(order.size, order.shippingMode);
    const price = priceOrder({
      ...order,
      unitPrice: toCents(duck.price),
      packageType: packaging.packageType,
    });

    return {
      ...packaging,
      unitPrice: duck.price,
      quantity: order.quantity,
      totalCost: toDollars(price.totalCost),
      breakdown: price.adjustments.map(toBreakdownLine),
      total: toDollars(price.total),
    };
  }

  /** The cheapest duck record that can supply the whole order on its own. */
  private async chooseDuck({ color, size, quantity }: Order): Promise<Duck> {
    const candidates = await this.catalog.findByVariant(color, size);
    if (candidates.length === 0) {
      throw notFound('DUCK_NOT_AVAILABLE', `There are no ${color} ${size} ducks in the warehouse`);
    }

    const chosen = candidates.find((duck) => duck.quantity >= quantity);
    if (chosen) return chosen;

    const largestAvailable = Math.max(...candidates.map((duck) => duck.quantity));
    throw conflict(
      'INSUFFICIENT_STOCK',
      `No single price has ${quantity} ${color} ${size} ducks in stock`,
      { largestAvailable },
    );
  }
}

const toBreakdownLine = ({ code, description, amount }: Adjustment) => ({
  code,
  description,
  type: amount < 0 ? 'discount' : 'increment',
  amount: toDollars(amount),
});
