import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { Color, Duck, Size } from '../../../shared/catalog.ts';
import { inTransaction, withConnection } from '../shared/db.ts';
import type { DuckChanges, NewDuck, SortOrder } from './duckSchemas.ts';

const SELECT_ACTIVE = `
  SELECT id, color, size, price, quantity, version FROM ducks WHERE deleted = FALSE`;

/** mysql2 returns DECIMAL as a string to avoid losing precision. */
type DuckRow = RowDataPacket & Omit<Duck, 'price'> & { price: string };

const toDuck = ({ id, color, size, price, quantity, version }: DuckRow): Duck => ({
  id,
  color,
  size,
  price: Number(price),
  quantity,
  version,
});

async function selectById(connection: PoolConnection, id: number): Promise<Duck | undefined> {
  const [rows] = await connection.execute<DuckRow[]>(`${SELECT_ACTIVE} AND id = ?`, [id]);
  return rows[0] && toDuck(rows[0]);
}

export class DuckRepository {
  constructor(private readonly pool: Pool) {}

  list(order: SortOrder): Promise<Duck[]> {
    const direction = order === 'asc' ? 'ASC' : 'DESC';
    return this.select(`${SELECT_ACTIVE} ORDER BY quantity ${direction}, id ASC`);
  }

  findById(id: number): Promise<Duck | undefined> {
    return withConnection(this.pool, (connection) => selectById(connection, id));
  }

  /** Active ducks of one color and size, cheapest first. */
  findByVariant(color: Color, size: Size): Promise<Duck[]> {
    return this.select(`${SELECT_ACTIVE} AND color = ? AND size = ? ORDER BY price ASC`, [
      color,
      size,
    ]);
  }

  /**
   * Creates the duck or merges its quantity into the matching active one. Both happen
   * in a single statement guarded by uq_active_duck. A SELECT followed by an INSERT
   * would let two simultaneous requests both conclude that no such duck exists.
   */
  addOrMerge({ color, size, price, quantity }: NewDuck): Promise<{ duck: Duck; merged: boolean }> {
    return inTransaction(this.pool, async (connection) => {
      const [result] = await connection.execute<ResultSetHeader>(
        `INSERT INTO ducks (color, size, price, quantity) VALUES (?, ?, ?, ?) AS incoming
         ON DUPLICATE KEY UPDATE
           id = LAST_INSERT_ID(ducks.id),
           quantity = ducks.quantity + incoming.quantity,
           version = ducks.version + 1`,
        [color, size, price, quantity],
      );
      // The row stays locked until commit, so this reads exactly what was written.
      const duck = await selectById(connection, result.insertId);
      if (!duck) throw new Error(`Duck ${result.insertId} vanished inside its own transaction`);
      // MySQL reports 1 affected row for an insert and 2 for an update.
      return { duck, merged: result.affectedRows > 1 };
    });
  }

  /** Returns undefined when no active duck has this id (and version, if one was given). */
  update(id: number, { price, quantity, version }: DuckChanges): Promise<Duck | undefined> {
    return inTransaction(this.pool, async (connection) => {
      const [result] = await connection.execute<ResultSetHeader>(
        `UPDATE ducks
         SET price = COALESCE(?, price), quantity = COALESCE(?, quantity), version = version + 1
         WHERE id = ? AND deleted = FALSE AND version = COALESCE(?, version)`,
        [price ?? null, quantity ?? null, id, version ?? null],
      );
      return result.affectedRows === 0 ? undefined : selectById(connection, id);
    });
  }

  /** Returns false when no active duck has this id. */
  markDeleted(id: number): Promise<boolean> {
    return inTransaction(this.pool, async (connection) => {
      const [result] = await connection.execute<ResultSetHeader>(
        'UPDATE ducks SET deleted = TRUE, version = version + 1 WHERE id = ? AND deleted = FALSE',
        [id],
      );
      return result.affectedRows === 1;
    });
  }

  private async select(sql: string, params: string[] = []): Promise<Duck[]> {
    const [rows] = await withConnection(this.pool, (connection) =>
      connection.execute<DuckRow[]>(sql, params),
    );
    return rows.map(toDuck);
  }
}
