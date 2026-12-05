import styles from './Stepper.module.css';

/**
 * Wizard header (post-a-job).
 *   <Stepper steps={['Job basics', 'Place & items', 'Budget & review']} current={2}
 *            onStepClick={(n) => goTo(n)} />
 * `current` is 1-based. Completed steps are clickable when onStepClick is given.
 */
export default function Stepper({ steps, current, onStepClick }) {
  return (
    <ol className={styles.stepper} aria-label={`Step ${current} of ${steps.length}`}>
      {steps.map((label, i) => {
        const n = i + 1;
        const state = n < current ? 'done' : n === current ? 'active' : 'todo';
        const clickable = onStepClick && n < current;
        const inner = (
          <>
            <span className={styles.circle} aria-hidden="true">
              {state === 'done' ? '✓' : n}
            </span>
            <span className={styles.label}>{label}</span>
          </>
        );
        return (
          <li
            key={label}
            className={`${styles.step} ${styles[state]}`}
            aria-current={state === 'active' ? 'step' : undefined}
          >
            {clickable ? (
              <button type="button" className={styles.button} onClick={() => onStepClick(n)}>
                {inner}
                <span className="visually-hidden"> (completed, go back to this step)</span>
              </button>
            ) : (
              <span className={styles.button}>{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
