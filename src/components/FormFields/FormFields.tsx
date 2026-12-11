import { cloneElement, ReactElement, useId } from "react";

export function Field({ label, children }: { label: string; children: ReactElement<{ id?: string }> }) {
  const generatedId = useId();
  const id = children.props.id ?? generatedId;
  return <div className="command-field"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>;
}

export function Select({
  label, value, onChange, options, empty = "Choose...", required = false,
}: {
  label: string; value: string; onChange: (value: string) => void;
  options: readonly (readonly [string, string])[]; empty?: string; required?: boolean;
}) {
  return (
    <Field label={`${label}${required ? " (required)" : ""}`}>
      <select required={required} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{empty}</option>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </Field>
  );
}
