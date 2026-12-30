import type { Duck } from '../../../shared/catalog.ts';
import type { SortOrder } from '../duckApi.ts';

interface Props {
  ducks: Duck[];
  order: SortOrder;
  onToggleOrder: () => void;
  onEdit: (duck: Duck) => void;
  onDelete: (duck: Duck) => void;
}

const usd = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 });

export function DuckTable({ ducks, order, onToggleOrder, onEdit, onDelete }: Props) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Id</th>
            <th>Color</th>
            <th>Size</th>
            <th className="number">Price</th>
            <th className="number" aria-sort={order === 'asc' ? 'ascending' : 'descending'}>
              <button type="button" className="link" onClick={onToggleOrder}>
                Quantity <span aria-hidden>{order === 'asc' ? '▲' : '▼'}</span>
              </button>
            </th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {ducks.map((duck) => (
            <tr key={duck.id}>
              <td>{duck.id}</td>
              <td>{duck.color}</td>
              <td>{duck.size}</td>
              <td className="number">{usd.format(duck.price)} USD</td>
              <td className="number">{duck.quantity}</td>
              <td>
                <button
                  type="button"
                  className="link"
                  aria-label={`Edit duck ${duck.id}`}
                  onClick={() => onEdit(duck)}
                >
                  edit
                </button>
                {' / '}
                <button
                  type="button"
                  className="link"
                  aria-label={`Delete duck ${duck.id}`}
                  onClick={() => onDelete(duck)}
                >
                  delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
