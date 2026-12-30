import { MAX_STOCK, type Duck } from '../../../shared/catalog.ts';
import { mysqlErrorCode } from '../shared/db.ts';
import { conflict, notFound } from '../shared/errors.ts';
import type { DuckRepository } from './duckRepository.ts';
import type { DuckChanges, NewDuck, SortOrder } from './duckSchemas.ts';

const duckNotFound = (id: number) => notFound('DUCK_NOT_FOUND', `Duck ${id} does not exist`);

export class DuckService {
  constructor(private readonly ducks: DuckRepository) {}

  list(order: SortOrder): Promise<Duck[]> {
    return this.ducks.list(order);
  }

  async add(duck: NewDuck): Promise<{ duck: Duck; merged: boolean }> {
    try {
      return await this.ducks.addOrMerge(duck);
    } catch (error) {
      if (mysqlErrorCode(error) !== 'ER_WARN_DATA_OUT_OF_RANGE') throw error;
      throw conflict('STOCK_LIMIT_EXCEEDED', `Merged stock would exceed ${MAX_STOCK} units`);
    }
  }

  async edit(id: number, changes: DuckChanges): Promise<Duck> {
    const updated = await this.update(id, changes);
    if (updated) return updated;

    const current = await this.ducks.findById(id);
    if (!current) throw duckNotFound(id);
    throw conflict(
      'DUCK_CHANGED',
      'This duck was changed by someone else. Reload it and try again',
      {
        current,
      },
    );
  }

  async delete(id: number): Promise<void> {
    if (!(await this.ducks.markDeleted(id))) throw duckNotFound(id);
  }

  private async update(id: number, changes: DuckChanges): Promise<Duck | undefined> {
    try {
      return await this.ducks.update(id, changes);
    } catch (error) {
      if (mysqlErrorCode(error) !== 'ER_DUP_ENTRY') throw error;
      throw conflict(
        'DUCK_ALREADY_EXISTS',
        'Another duck with this color, size and price already exists',
      );
    }
  }
}
