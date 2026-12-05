import styles from './Badge.module.css';

/** <Badge tone="neutral|primary|success|warning|danger|accent">Vehicle needed</Badge> */
export default function Badge({ tone = 'neutral', icon, children }) {
  return (
    <span className={`${styles.badge} ${styles[tone]}`}>
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </span>
  );
}
