import { Link } from 'react-router-dom';
import { Avatar } from '../../components/ui';
import styles from './PersonLink.module.css';

/** Avatar + name linking to /users/:id. Use for every person shown in the app. */
export default function PersonLink({ person, size = 'md', children }) {
  if (!person) return null;
  return (
    <span className={styles.person}>
      <Link
        to={`/users/${person.id}`}
        className={styles.avatarLink}
        tabIndex={-1}
        aria-hidden="true"
      >
        <Avatar src={person.avatarUrl} name={person.name} size={size} />
      </Link>
      <span className={styles.text}>
        <Link to={`/users/${person.id}`} className={styles.name}>
          {person.name}
        </Link>
        {children && <span className={styles.meta}>{children}</span>}
      </span>
    </span>
  );
}
