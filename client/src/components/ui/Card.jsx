import styles from './Card.module.css';

/**
 * <Card>…</Card>  ·  <Card padding="sm|md|lg|none" as="article" interactive>
 * `interactive` adds a hover lift (use for clickable job cards).
 */
export default function Card({
  as: Tag = 'div',
  padding = 'md',
  interactive = false,
  className = '',
  children,
  ...rest
}) {
  return (
    <Tag
      className={`${styles.card} ${styles[padding]} ${interactive ? styles.interactive : ''} ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
