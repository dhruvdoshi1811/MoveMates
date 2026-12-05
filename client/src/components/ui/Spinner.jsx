import styles from './Spinner.module.css';

/** <Spinner size="sm|md|lg" label="Loading jobs…" />  — `inline` for use inside text/buttons. */
export default function Spinner({ size = 'md', label = 'Loading…', inline = false }) {
  return (
    <span className={inline ? styles.inline : styles.wrap} role="status">
      <span className={`${styles.spinner} ${styles[size]}`} aria-hidden="true" />
      {label ? (
        <span className={styles.label}>{label}</span>
      ) : (
        <span className="visually-hidden">Loading</span>
      )}
    </span>
  );
}
