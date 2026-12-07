import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getMyOffers } from '../../api/offers';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  StatusTimeline,
} from '../../components/ui';
import WithdrawButton from '../Jobs/WithdrawButton';
import { OFFER_STATUS, formatWindow, money } from '../Jobs/jobFormat';
import styles from './MyApplications.module.css';

const FINISHED = ['completed', 'cancelled'];

const TABS = [
  {
    key: 'pending',
    label: 'Pending',
    match: (o) => o.status === 'pending',
    empty: {
      icon: '📨',
      title: 'No pending applications',
      message: 'Apply to a job and it will wait here until the poster decides.',
    },
  },
  {
    key: 'accepted',
    label: 'Accepted',
    match: (o) => o.status === 'accepted' && !FINISHED.includes(o.job.status),
    empty: {
      icon: '🤝',
      title: 'No accepted jobs yet',
      message: 'When a poster accepts you, the job and its progress show up here.',
    },
  },
  {
    key: 'past',
    label: 'Past',
    match: (o) =>
      ['declined', 'withdrawn'].includes(o.status) ||
      (o.status === 'accepted' && FINISHED.includes(o.job.status)),
    empty: {
      icon: '🗂️',
      title: 'Nothing here yet',
      message: 'Finished, declined and withdrawn applications end up here.',
    },
  },
];

function pastLabel(offer) {
  if (offer.status === 'accepted') {
    return offer.job.status === 'completed'
      ? { label: 'Completed', tone: 'success' }
      : { label: 'Job cancelled', tone: 'danger' };
  }
  return OFFER_STATUS[offer.status];
}

function ApplicationCard({ offer, onWithdrawn }) {
  const { job } = offer;
  const status = offer.status === 'pending' ? OFFER_STATUS.pending : pastLabel(offer);
  const linkState = {
    backTo: `/applications${window.location.search}`,
    backLabel: 'Back to my applications',
  };
  return (
    <Card as="article" className={styles.card}>
      <div className={styles.top}>
        <h2 className={styles.jobTitle}>
          <Link to={`/jobs/${job.id}`} state={linkState}>
            {job.title}
          </Link>
        </h2>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <p className={styles.meta}>
        {formatWindow(job)} · {job.pickup?.address}
      </p>
      <div className={styles.details}>
        <span>
          Your price: <strong>{money(offer.price)}</strong>
          {offer.isCounterOffer && (
            <span className="muted"> (proposed, listed {money(job.budgetPerHelper)})</span>
          )}
        </span>
        {job.poster && (
          <span className={styles.poster}>
            <Avatar src={job.poster.avatarUrl} name={job.poster.name} size="sm" />
            <Link to={`/users/${job.poster.id}`}>{job.poster.name}</Link>
          </span>
        )}
      </div>

      {offer.status === 'accepted' && <StatusTimeline status={job.status} />}

      <div className={styles.actions}>
        {offer.status === 'pending' && (
          <WithdrawButton offerId={offer.id} size="sm" variant="ghost" onWithdrawn={onWithdrawn} />
        )}
        {offer.status === 'accepted' && job.status === 'completed' && (
          <Button to={`/my-jobs/${job.id}/review`} size="sm">
            Rate your poster
          </Button>
        )}
        <Button to={`/jobs/${job.id}`} state={linkState} size="sm" variant="secondary">
          View job
        </Button>
      </div>
    </Card>
  );
}

export default function MyApplications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabKey = TABS.some((t) => t.key === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'pending';
  const [state, setState] = useState({ status: 'loading', items: [] });
  const [tick, setTick] = useState(0);
  const tabRefs = useRef({});

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    getMyOffers({ signal: controller.signal })
      .then((data) => setState({ status: 'ready', items: data.items }))
      .catch((err) => {
        if (err.name !== 'AbortError')
          setState({ status: 'error', items: [], message: err.message });
      });
    return () => controller.abort();
  }, [tick]);

  const grouped = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.key, state.items.filter(t.match)])),
    [state.items],
  );

  const selectTab = (key, focus = false) => {
    setSearchParams(key === 'pending' ? {} : { tab: key }, { replace: true });
    if (focus) tabRefs.current[key]?.focus();
  };

  function onTabKeyDown(e) {
    const i = TABS.findIndex((t) => t.key === tabKey);
    let next = null;
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    if (e.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length];
    if (e.key === 'Home') next = TABS[0];
    if (e.key === 'End') next = TABS[TABS.length - 1];
    if (next) {
      e.preventDefault();
      selectTab(next.key, true);
    }
  }

  const markWithdrawn = (updated) =>
    setState((s) => ({
      ...s,
      items: s.items.map((o) => (o.id === updated.id ? { ...o, status: updated.status } : o)),
    }));

  const tab = TABS.find((t) => t.key === tabKey);
  const items = grouped[tabKey];

  let panel;
  if (state.status === 'loading') {
    panel = (
      <div className={styles.list} aria-busy="true">
        {[1, 2].map((n) => (
          <Card key={n}>
            <Skeleton width="60%" height={22} />
            <Skeleton lines={2} />
          </Card>
        ))}
      </div>
    );
  } else if (state.status === 'error') {
    panel = (
      <EmptyState
        icon="⚠️"
        title="We couldn't load your applications"
        message={state.message}
        action={<Button onClick={() => setTick((n) => n + 1)}>Try again</Button>}
      />
    );
  } else if (!items.length) {
    panel = (
      <EmptyState
        icon={tab.empty.icon}
        title={tab.empty.title}
        message={tab.empty.message}
        action={<Button to="/jobs">Find jobs</Button>}
      />
    );
  } else {
    panel = (
      <ul className={styles.list}>
        {items.map((offer) => (
          <li key={offer.id}>
            <ApplicationCard offer={offer} onWithdrawn={markWithdrawn} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={`container page ${styles.page}`}>
      <h1>My applications</h1>
      <div className={styles.tabs} role="tablist" aria-label="Application status">
        {TABS.map((t) => {
          const selected = t.key === tabKey;
          return (
            <button
              key={t.key}
              ref={(el) => {
                tabRefs.current[t.key] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={selected}
              aria-controls={`panel-${t.key}`}
              tabIndex={selected ? 0 : -1}
              className={`${styles.tab} ${selected ? styles.tabActive : ''}`}
              onClick={() => selectTab(t.key)}
              onKeyDown={onTabKeyDown}
            >
              {t.label}
              {state.status === 'ready' && (
                <span className={styles.count}>{grouped[t.key].length}</span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`panel-${tabKey}`}
        aria-labelledby={`tab-${tabKey}`}
        className={styles.panel}
      >
        {panel}
      </div>
    </div>
  );
}
