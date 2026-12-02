import styles from "./segmented.module.scss";

/**
 * A choice of a few options side by side (sorting the heatmap or the live grid): native radios in a `fieldset`
 * whose `label` is its legend, for screen readers only. The chosen option is a raised `surface-1` segment on a
 * `surface-2` track; it keeps an edge in forced colours, where fills vanish. Controlled: `onChange` gets the new
 * value.
 */
export function Segmented<Value extends string>({
  label,
  name,
  options,
  value,
  onChange,
}: {
  label: string;
  name: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <fieldset className={styles.segmented}>
      <legend className={styles.legend}>{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className={styles.input}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
