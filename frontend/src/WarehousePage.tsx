import { useState } from 'react';
import type { Duck } from '../../shared/catalog.ts';
import { ActionDialog } from './components/ActionDialog.tsx';
import { DuckForm } from './components/DuckForm.tsx';
import { DuckTable } from './components/DuckTable.tsx';
import { duckApi, type DuckFormValues, type SortOrder } from './duckApi.ts';
import { useDucks } from './useDucks.ts';

type OpenDialog = { kind: 'add' } | { kind: 'edit' | 'delete'; duck: Duck };

export function WarehousePage() {
  const [order, setOrder] = useState<SortOrder>('desc');
  const [dialog, setDialog] = useState<OpenDialog>();
  const [notice, setNotice] = useState('');
  const { ducks, error, reload } = useDucks(order);
  const close = () => setDialog(undefined);

  /** Reloads even after a failure, since that often means the listing is out of date. */
  async function run(action: () => Promise<string>) {
    try {
      setNotice(await action());
      close();
    } finally {
      void reload();
    }
  }

  const add = (values: DuckFormValues) =>
    run(async () => {
      const { duck, merged } = await duckApi.add(values);
      return merged
        ? `Added ${values.quantity} to duck ${duck.id}, which now has ${duck.quantity}.`
        : `Created duck ${duck.id}.`;
    });

  const edit = (duck: Duck, values: DuckFormValues) =>
    run(async () => {
      await duckApi.edit(duck, values);
      return `Saved duck ${duck.id}.`;
    });

  const remove = (duck: Duck) =>
    run(async () => {
      await duckApi.delete(duck);
      return `Deleted duck ${duck.id}.`;
    });

  return (
    <main>
      <h1>Duck Warehouse</h1>
      <button type="button" className="primary" onClick={() => setDialog({ kind: 'add' })}>
        Add duck
      </button>
      <p role="status">{notice}</p>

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
          onEdit={(duck) => setDialog({ kind: 'edit', duck })}
          onDelete={(duck) => setDialog({ kind: 'delete', duck })}
        />
      )}

      {dialog?.kind === 'add' && <DuckForm onSave={add} onClose={close} />}
      {dialog?.kind === 'edit' && (
        <DuckForm
          duck={dialog.duck}
          onSave={(values) => edit(dialog.duck, values)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ActionDialog
          title={`Delete duck ${dialog.duck.id}?`}
          confirmLabel="Delete"
          danger
          onConfirm={() => remove(dialog.duck)}
          onClose={close}
        >
          <p>
            The {dialog.duck.color} {dialog.duck.size} duck and its {dialog.duck.quantity} units
            will be removed from the listing.
          </p>
        </ActionDialog>
      )}
    </main>
  );
}
