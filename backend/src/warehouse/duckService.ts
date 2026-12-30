import type { Duck } from '../../../shared/catalog.ts';
import type { DuckRepository } from './duckRepository.ts';
import type { NewDuck, SortOrder } from './duckSchemas.ts';

export class DuckService {
  constructor(private readonly ducks: DuckRepository) {}

  list(order: SortOrder): Promise<Duck[]> {
    return this.ducks.list(order);
  }

  add(duck: NewDuck): Promise<{ duck: Duck; merged: boolean }> {
    return this.ducks.addOrMerge(duck);
  }
}
