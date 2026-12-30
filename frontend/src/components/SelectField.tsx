interface Props {
  name: string;
  label: string;
  options: readonly string[];
  /** When set, the field shows this value and is read-only. */
  fixedValue?: string;
}

export function SelectField({ name, label, options, fixedValue }: Props) {
  return (
    <label>
      {label}
      {fixedValue ? (
        <input value={fixedValue} readOnly />
      ) : (
        <select name={name} required defaultValue="">
          <option value="" disabled>
            Choose…
          </option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
    </label>
  );
}
