import {
  COLORS,
  MAX_PRICE,
  MAX_STOCK,
  SIZES,
  type Color,
  type Size,
} from '../../../shared/catalog.ts';
import type { DuckFormValues } from '../duckApi.ts';
import { ActionDialog } from './ActionDialog.tsx';
import { SelectField } from './SelectField.tsx';

interface Props {
  onSave: (values: DuckFormValues) => Promise<void>;
  onClose: () => void;
}

export function DuckForm({ onSave, onClose }: Props) {
  return (
    <ActionDialog
      title="Add duck"
      confirmLabel="Add duck"
      onClose={onClose}
      onConfirm={(form) =>
        onSave({
          color: form.get('color') as Color,
          size: form.get('size') as Size,
          price: Number(form.get('price')),
          quantity: Number(form.get('quantity')),
        })
      }
    >
      <SelectField name="color" label="Color" options={COLORS} />
      <SelectField name="size" label="Size" options={SIZES} />
      <label>
        Price (USD)
        <input name="price" type="number" required min={0.01} max={MAX_PRICE} step={0.01} />
      </label>
      <label>
        Quantity
        <input name="quantity" type="number" required min={1} max={MAX_STOCK} step={1} />
      </label>
    </ActionDialog>
  );
}
