import { useState } from 'react';
import { DuckTable } from './components/DuckTable.tsx';
import type { SortOrder } from './duckApi.ts';
import { useDucks } from './useDucks.ts';

export function WarehousePage() {
  const [order, setOrder] = useState<SortOrder>('desc');
  const { ducks, error, reload } = useDucks(order);

  return (
    <main>
      <h1>Duck Warehouse</h1>

      {error && (
        <p role="alert">
          {error}{' '}
          <button type="button" className="link" onClick={() => void reload()}>
            Retry
          </button>
        </p>
      )}
      {!ducks && !error && <p>Loading ducks…</p>}
      {ducks?.length === 0 && <p>No ducks yet. Add the first one.</p>}
      {ducks && ducks.length > 0 && (
        <DuckTable
          ducks={ducks}
          order={order}
          onToggleOrder={() => setOrder(order === 'asc' ? 'desc' : 'asc')}
        />
      )}
    </main>
  );
}
