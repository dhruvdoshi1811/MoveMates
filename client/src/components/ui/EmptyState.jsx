import styles from './EmptyState.module.css';

/**
 * <EmptyState icon="📦" title="No jobs match your filters"
 *             message="Try a wider distance or clear filters."
 *             action={<Button onClick={clear}>Clear filters</Button>} />
 */
export default function EmptyState({ icon = '📭', title, message, action }) {
  return (
    <div className={styles.empty}>
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      {title && <h2 className={styles.title}>{title}</h2>}
      {message && <p className={styles.message}>{message}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
