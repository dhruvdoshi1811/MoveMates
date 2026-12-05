import { useId } from 'react';
import styles from './forms.module.css';

/**
 * Single-choice group shown as tappable cards (role, job type, building access).
 *   <RadioCards legend="Job type" value={type} onChange={setType} error={errors.type}
 *               options={[{ value: 'packing', label: 'Packing', icon: '📦', hint: '…' }]}
 *               columns={4} />
 * columns: 2 | 3 | 4 (3 stacks on phones unless `compact`).
 */
export default function RadioCards({
  legend,
  options,
  value,
  onChange,
  error,
  required = false,
  columns = 3,
  compact = false,
}) {
  const name = useId();
  const errorId = `${name}-error`;
  const gridClass = [styles.cards, styles[`cols${columns}`], compact ? styles.compact : '']
    .filter(Boolean)
    .join(' ');

  return (
    <fieldset className={styles.fieldset} aria-describedby={error ? errorId : undefined}>
      <legend className={styles.legend}>
        {legend}
        {required && (
          <span className={styles.required} aria-hidden="true">
            {' *'}
          </span>
        )}
      </legend>
      <div className={gridClass}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <label
              key={option.value}
              className={`${styles.card} ${selected ? styles.cardSelected : ''}`}
            >
              <input
                type="radio"
                className={styles.radio}
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                aria-invalid={error ? true : undefined}
              />
              {option.icon && (
                <span className={styles.cardIcon} aria-hidden="true">
                  {option.icon}
                </span>
              )}
              <span className={styles.cardLabel}>{option.label}</span>
              {option.hint && <span className={styles.cardHint}>{option.hint}</span>}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}