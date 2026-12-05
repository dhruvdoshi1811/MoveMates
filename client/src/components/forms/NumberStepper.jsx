import { useId } from 'react';
import styles from './forms.module.css';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * − value + control for small numbers (hours, helpers, floors, quantities).
 *   <NumberStepper label="Helpers needed" value={2} min={1} max={6} onChange={setHelpers}
 *                  format={(n) => `${n} helpers`} hint="…" />
 */
export default function NumberStepper({
  label,
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  format = String,
  hint,
  hideLabel = false,
  className = '',
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = hint ? `${id}-hint` : undefined;
  const name = label.toLowerCase();

  return (
    <div className={`${styles.field} ${className}`}>
      <span id={labelId} className={hideLabel ? 'visually-hidden' : styles.label}>
        {label}
      </span>
      <div className={styles.stepper} role="group" aria-labelledby={labelId} aria-describedby={hintId}>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => onChange(Math.max(min, round2(value - step)))}
          disabled={value <= min}
          aria-label={`Decrease ${name}`}
        >
          −
        </button>
        <output className={styles.stepValue} aria-live="polite">
          {format(value)}
        </output>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => onChange(Math.min(max, round2(value + step)))}
          disabled={value >= max}
          aria-label={`Increase ${name}`}
        >
          +
        </button>
      </div>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}