interface Props {
  name: string;
  label: string;
  options: readonly string[];
}

export function SelectField({ name, label, options }: Props) {
  return (
    <label>
      {label}
      <select name={name} required defaultValue="">
        <option value="" disabled>
          Choose…
        </option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
