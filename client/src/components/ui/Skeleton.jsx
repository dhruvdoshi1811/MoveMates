import styles from './Skeleton.module.css';

/**
 * Placeholder shimmer while data loads (better than a spinner for lists/cards).
 *   <Skeleton width="60%" height={20} />   <Skeleton lines={3} />
 */
export default function Skeleton({ width = '100%', height = 16, lines, radius }) {
  if (lines) {
    return (
      <span className={styles.lines} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <span
            key={i}
            className={styles.skeleton}
            style={{ width: i === lines - 1 ? '60%' : '100%', height }}
          />
        ))}
      </span>
    );
  }
  return (
    <span
      className={styles.skeleton}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}
