import { Outlet } from 'react-router-dom';
import NavBar from './NavBar';
import styles from './AppShell.module.css';

/** Layout for logged-in pages: NavBar + page content. Pages render inside <Outlet />. */
export default function AppShell() {
  return (
    <div className={styles.shell}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <NavBar />
      <main id="main" className={styles.main} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
