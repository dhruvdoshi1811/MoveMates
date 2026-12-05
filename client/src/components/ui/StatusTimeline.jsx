import styles from './StatusTimeline.module.css';

export const JOB_STEPS = [
  { status: 'open', label: 'Open' },
  { status: 'confirmed', label: 'Helpers confirmed' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'completed', label: 'Completed' },
];

/**
 * Job status timeline: Open → Helpers confirmed → In progress → Completed.
 *   <StatusTimeline status={job.status} />
 * The current step is highlighted; earlier steps get a ✓. Cancelled jobs show a banner.
 */
export default function StatusTimeline({ status }) {
  if (status === 'cancelled') {
    return (
      <div className={styles.cancelled} role="status">
        This job was cancelled.
      </div>
    );
  }
  const currentIndex = Math.max(
    0,
    JOB_STEPS.findIndex((s) => s.status === status),
  );
  const isComplete = status === 'completed';

  return (
    <ol className={styles.timeline} aria-label="Job status">
      {JOB_STEPS.map((step, i) => {
        const done = i < currentIndex || (isComplete && i === currentIndex);
        const active = i === currentIndex && !isComplete;
        const state = done ? 'done' : active ? 'active' : 'todo';
        return (
          <li
            key={step.status}
            className={`${styles.step} ${styles[state]}`}
            aria-current={active ? 'step' : undefined}
          >
            <span className={styles.dot} aria-hidden="true">
              {done ? '✓' : i + 1}
            </span>
            <span className={styles.label}>
              {step.label}
              <span className="visually-hidden">
                {done ? ' (done)' : active ? ' (current)' : ' (upcoming)'}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
