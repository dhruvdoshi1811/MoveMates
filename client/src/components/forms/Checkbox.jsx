import styles from './forms.module.css';

/** <Checkbox label="A vehicle is needed" hint="…" checked={v} onChange={setV} />  (onChange gets a boolean) */
export default function Checkbox({ label, hint, checked, onChange, disabled = false }) {
  return (
    <label className={`${styles.checkboxRow} ${disabled ? styles.disabled : ''}`}>
      <input
        type="checkbox"
        className={styles.checkbox}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={styles.checkboxText}>
        <span className={styles.checkboxLabel}>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </span>
    </label>
  );
}