import { useState } from 'react';
import styles from './Avatar.module.css';

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

/** <Avatar src={user.avatarUrl} name={user.name} size="sm|md|lg|xl" />  — falls back to initials. */
export default function Avatar({ src, name, size = 'md' }) {
  const [broken, setBroken] = useState(false);
  const showImage = src && !broken;
  return (
    <span className={`${styles.avatar} ${styles[size]}`} title={name}>
      {showImage ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={styles.img}
        />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
      <span className="visually-hidden">{name}</span>
    </span>
  );
}
