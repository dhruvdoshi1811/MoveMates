import { useId } from 'react';
import styles from './Field.module.css';

/**
 * Labeled text field with hint + inline error.
 *   <Input label="Hourly rate" type="number" prefix="$" suffix="/ hr" hint="Typical: $15–22/hr"
 *          value={rate} onChange={(e) => setRate(e.target.value)} error={errors.rate} />
 * `multiline` renders a <textarea>.
 */
export default function Input({
  label,
  hint,
  error,
  prefix,
  suffix,
  multiline = false,
  required,
  id: idProp,
  className = '',
  ...rest
}) {
  const autoId = useId();
  const id = idProp || autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const Tag = multiline ? 'textarea' : 'input';

  return (
    <div className={`${styles.field} ${className}`}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label}
          {required && (
            <span className={styles.required} aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
      )}
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        {prefix && <span className={styles.affix}>{prefix}</span>}
        <Tag
          id={id}
          className={multiline ? styles.textarea : styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined}
          required={required}
          {...rest}
        />
        {suffix && <span className={styles.affix}>{suffix}</span>}
      </div>
      {error ? (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={hintId} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
