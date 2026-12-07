import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  announceNotificationsChanged,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api/notifications';
import { Button, Card, EmptyState, Skeleton, useToast } from '../../components/ui';
import { timeAgo } from '../MyJobs/myJobsFormat';
import styles from './Notifications.module.css';

const PAGE_SIZE = 30;

const ICONS = {
  offer_received: '📨',
  offer_accepted: '🤝',
  offer_declined: '🙅',
  job_confirmed: '✅',
  job_started: '🚚',
  job_completed: '🏁',
  job_cancelled: '🚫',
  review_received: '⭐',
};

export default function Notifications() {
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, unreadCount: 0 });
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    getNotifications({ page: 1, pageSize: PAGE_SIZE }, { signal: controller.signal })
      .then((data) => {
        setPage(1);
        setState({ status: 'ready', ...data });
      })
      .catch((err) => {
        if (err.name !== 'AbortError')
          setState((s) => ({ ...s, status: 'error', message: err.message }));
      });
    return () => controller.abort();
  }, [tick]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const data = await getNotifications({ page: page + 1, pageSize: PAGE_SIZE });
      setPage(page + 1);
      setState((s) => ({ ...s, items: [...s.items, ...data.items], total: data.total }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function markAll() {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setState((s) => ({
        ...s,
        unreadCount: 0,
        items: s.items.map((n) => ({ ...n, read: true })),
      }));
      announceNotificationsChanged();
      toast.success('All caught up.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMarkingAll(false);
    }
  }

  function open(note) {
    if (note.read) return;
    setState((s) => ({
      ...s,
      unreadCount: Math.max(0, s.unreadCount - 1),
      items: s.items.map((n) => (n.id === note.id ? { ...n, read: true } : n)),
    }));
    markNotificationRead(note.id)
      .then(announceNotificationsChanged)
      .catch(() => {}); // Not worth interrupting navigation for.
  }

  let content;
  if (state.status === 'loading') {
    content = (
      <Card padding="none" aria-busy="true">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className={styles.skeletonRow}>
            <Skeleton lines={2} />
          </div>
        ))}
      </Card>
    );
  } else if (state.status === 'error') {
    content = (
      <EmptyState
        icon="⚠️"
        title="We couldn't load your notifications"
        message={state.message}
        action={<Button onClick={() => setTick((n) => n + 1)}>Try again</Button>}
      />
    );
  } else if (!state.items.length) {
    content = (
      <EmptyState
        icon="🔔"
        title="No notifications yet"
        message="We'll let you know when someone applies to your job, accepts you, or leaves a review."
        action={<Button to="/jobs">Find jobs</Button>}
      />
    );
  } else {
    content = (
      <>
        <Card padding="none">
          <ul className={styles.list}>
            {state.items.map((note) => {
              const body = (
                <>
                  <span className={styles.icon} aria-hidden="true">
                    {ICONS[note.type] || '🔔'}
                  </span>
                  <span className={styles.text}>
                    <span className={styles.message}>{note.message}</span>
                    <span className={styles.time}>{timeAgo(note.createdAt)}</span>
                  </span>
                  {!note.read && (
                    <span className={styles.dot}>
                      <span className="visually-hidden">Unread</span>
                    </span>
                  )}
                </>
              );
              const cls = `${styles.item} ${note.read ? '' : styles.unread}`;
              return (
                <li key={note.id}>
                  {note.link ? (
                    <Link to={note.link} className={cls} onClick={() => open(note)}>
                      {body}
                    </Link>
                  ) : (
                    <div className={cls}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
        {state.items.length < state.total && (
          <div className={styles.more}>
            <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
              Show older notifications
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <h1>Notifications</h1>
          {state.status === 'ready' && (
            <p className="muted" role="status">
              {state.unreadCount ? `${state.unreadCount} unread` : "You're all caught up."}
            </p>
          )}
        </div>
        {state.unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={markAll} loading={markingAll}>
            Mark all read
          </Button>
        )}
      </header>
      {content}
    </div>
  );
}
