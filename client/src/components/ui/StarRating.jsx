import { useId, useState } from 'react';
import styles from './StarRating.module.css';

/**
 * Display:  <StarRating value={4.8} count={18} />            → ★ 4.8 (18)
 * Input:    <StarRating value={stars} onChange={setStars} label="Rate Arjun K." />
 * The input version is a radio group (keyboard: arrow keys) with 44px touch targets.
 */
export default function StarRating({ value = 0, count, onChange, label = 'Rating', size = 'md' }) {
  const name = useId();
  const [hover, setHover] = useState(0);

  if (!onChange) {
    const hasRating = count === undefined ? value > 0 : count > 0;
    return (
      <span className={`${styles.display} ${styles[size]}`}>
        <span className={styles.star} aria-hidden="true">
          ★
        </span>
        {hasRating ? (
          <>
            <span className={styles.value}>{Number(value).toFixed(1)}</span>
            {count !== undefined && <span className={styles.count}>({count})</span>}
            <span className="visually-hidden">out of 5 stars</span>
          </>
        ) : (
          <span className={styles.count}>New</span>
        )}
      </span>
    );
  }

  const shown = hover || value;
  return (
    <fieldset className={styles.input} onMouseLeave={() => setHover(0)}>
      <legend className="visually-hidden">{label}</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label
          key={n}
          className={`${styles.option} ${n <= shown ? styles.on : ''}`}
          onMouseEnter={() => setHover(n)}
        >
          <input
            type="radio"
            name={name}
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
            className="visually-hidden"
          />
          <span aria-hidden="true">★</span>
          <span className="visually-hidden">
            {n} star{n > 1 ? 's' : ''}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
