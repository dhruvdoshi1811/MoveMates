import styles from './Chip.module.css';

/**
 * Toggle chip for filters / multi-select:
 *   <Chip selected={days.includes('M')} onClick={() => toggle('M')}>M</Chip>
 * Removable filter chip:
 *   <Chip selected onRemove={() => clear('vehicle')}>Vehicle needed</Chip>
 */
export default function Chip({ selected = false, onClick, onRemove, icon, children, disabled }) {
  if (onRemove) {
    return (
      <span className={`${styles.chip} ${styles.selected}`}>
        {icon && <span aria-hidden="true">{icon}</span>}
        <span>{children}</span>
        <button
          type="button"
          className={styles.remove}
          onClick={onRemove}
          aria-label={`Remove filter: ${typeof children === 'string' ? children : ''}`}
        >
          ✕
        </button>
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`${styles.chip} ${selected ? styles.selected : ''}`}
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
