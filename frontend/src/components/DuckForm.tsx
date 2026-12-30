import {
  COLORS,
  MAX_PRICE,
  MAX_STOCK,
  SIZES,
  type Color,
  type Duck,
  type Size,
} from '../../../shared/catalog.ts';
import type { DuckFormValues } from '../duckApi.ts';
import { ActionDialog } from './ActionDialog.tsx';
import { SelectField } from './SelectField.tsx';

interface Props {
  /** The duck being edited; leave out to add a new one. */
  duck?: Duck;
  onSave: (values: DuckFormValues) => Promise<void>;
  onClose: () => void;
}

export function DuckForm({ duck, onSave, onClose }: Props) {
  return (
    <ActionDialog
      title={duck ? `Edit duck ${duck.id}` : 'Add duck'}
      confirmLabel={duck ? 'Save changes' : 'Add duck'}
      onClose={onClose}
      onConfirm={(form) =>
        onSave({
          color: duck?.color ?? (form.get('color') as Color),
          size: duck?.size ?? (form.get('size') as Size),
          price: Number(form.get('price')),
          quantity: Number(form.get('quantity')),
        })
      }
    >
      <SelectField name="color" label="Color" options={COLORS} fixedValue={duck?.color} />
      <SelectField name="size" label="Size" options={SIZES} fixedValue={duck?.size} />
      <label>
        Price (USD)
        <input
          name="price"
          type="number"
          required
          min={0.01}
          max={MAX_PRICE}
          step={0.01}
          defaultValue={duck?.price}
        />
      </label>
      <label>
        Quantity
        <input
          name="quantity"
          type="number"
          required
          // Stock can be edited down to nothing, but adding zero ducks is a mistake.
          min={duck ? 0 : 1}
          max={MAX_STOCK}
          step={1}
          defaultValue={duck?.quantity}
        />
      </label>
    </ActionDialog>
  );
}
