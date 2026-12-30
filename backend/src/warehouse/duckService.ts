import type { Duck } from '../../../shared/catalog.ts';
import type { DuckRepository } from './duckRepository.ts';
import type { NewDuck } from './duckSchemas.ts';

export class DuckService {
  constructor(private readonly ducks: DuckRepository) {}

  add(duck: NewDuck): Promise<{ duck: Duck; merged: boolean }> {
    return this.ducks.addOrMerge(duck);
  }
}
