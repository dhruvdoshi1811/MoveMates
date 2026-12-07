import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { NOTIFICATIONS_CHANGED, getNotifications } from '../api/notifications';

const POLL_MS = 30_000;

// Unread notification count for the NavBar bell badge.
// Polls GET /api/notifications every 30s, on route change, when the tab regains focus,
// and whenever a page announces that notifications changed (e.g. "Mark all read").
export default function useUnreadCount() {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let controller = new AbortController();

    function refresh() {
      if (document.visibilityState === 'hidden') return;
      controller.abort();
      controller = new AbortController();
      getNotifications({ pageSize: 1 }, { signal: controller.signal })
        .then((data) => setCount(data.unreadCount))
        .catch(() => {}); // Keep the last count; the next poll will retry.
    }

    refresh();
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [pathname]);

  return count;
}
