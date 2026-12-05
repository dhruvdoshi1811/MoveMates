import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import useUnreadCount from '../../hooks/useUnreadCount';
import { Avatar, useToast } from '../ui';
import { BellIcon, BriefcaseIcon, InboxIcon, PlusIcon, SearchIcon, TruckLogo } from './icons';
import styles from './NavBar.module.css';

// Main destinations. On desktop they sit in the top bar; on mobile in the bottom tab bar.
const NAV_ITEMS = [
  { to: '/jobs', label: 'Find jobs', Icon: SearchIcon },
  { to: '/post', label: 'Post a job', Icon: PlusIcon },
  { to: '/my-jobs', label: 'My jobs', Icon: BriefcaseIcon },
  { to: '/applications', label: 'Applications', Icon: InboxIcon, mobileOnly: true },
];

export function Logo({ to = '/' }) {
  return (
    <Link to={to} className={styles.logo} aria-label="MoveMates home">
      <TruckLogo />
      <span>
        Move<span className={styles.logoAccent}>Mates</span>
      </span>
    </Link>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => setOpen(false), [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function handleLogout() {
    await logout();
    toast.info('You are logged out.');
    navigate('/');
  }

  return (
    <div className={styles.menuWrap} ref={ref}>
      <button
        type="button"
        className={styles.avatarButton}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
      >
        <Avatar src={user.avatarUrl} name={user.name} size="md" />
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <div className={styles.menuHeader}>
            <strong>{user.name}</strong>
            <span className={styles.menuEmail}>{user.email}</span>
          </div>
          <Link role="menuitem" to={`/users/${user.id}`} className={styles.menuItem}>
            My profile
          </Link>
          <Link role="menuitem" to="/profile/edit" className={styles.menuItem}>
            Edit profile
          </Link>
          <Link role="menuitem" to="/applications" className={styles.menuItem}>
            My applications
          </Link>
          <Link role="menuitem" to="/notifications" className={styles.menuItem}>
            Notifications
          </Link>
          <button role="menuitem" type="button" className={styles.menuItem} onClick={handleLogout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export default function NavBar() {
  const unread = useUnreadCount();

  return (
    <>
      <header className={styles.topbar}>
        <div className={`container ${styles.inner}`}>
          <Logo to="/jobs" />
          <nav className={styles.desktopNav} aria-label="Main">
            {NAV_ITEMS.filter((i) => !i.mobileOnly).map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className={styles.actions}>
            <Link
              to="/notifications"
              className={styles.iconButton}
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            >
              <BellIcon />
              {unread > 0 && (
                <span className={styles.badge} aria-hidden="true">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
            <UserMenu />
          </div>
        </div>
      </header>

      <nav className={styles.tabbar} aria-label="Main">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
          >
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </>
  );
}
