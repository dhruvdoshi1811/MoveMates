import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getPeakSchedule } from '../../api/moveOutWeek';
import { Badge, Button, Card, Chip, EmptyState, Skeleton } from '../../components/ui';
import { accessTag, money, perHour, plural, typeIcon, typeLabel } from '../Jobs/jobFormat';
import styles from './MoveOutWeek.module.css';

const WINDOW_OPTIONS = [
  { value: 'move-out', label: 'Move-out (May)', icon: '📦' },
  { value: 'move-in', label: 'Move-in (Aug)', icon: '🏠' },
];

// Day keys are Champaign calendar days ("2027-05-01"); format them as plain dates.
const asDate = (key) => new Date(`${key}T12:00:00Z`);
const dayFormat = (key, opts) =>
  asDate(key).toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
const fullDay = (key) => dayFormat(key, { weekday: 'long', month: 'long', day: 'numeric' });
const shortWeekday = (key) => dayFormat(key, { weekday: 'short' });
const dayOfMonth = (key) => dayFormat(key, { day: 'numeric' });

/** "May 1–20, 2027" */
function rangeLabel(w) {
  const [year, , from] = w.firstDay.split('-').map(Number);
  const to = Number(w.lastDay.split('-')[2]);
  return `${dayFormat(w.firstDay, { month: 'long' })} ${from}–${to}, ${year}`;
}

const startTime = (date) =>
  new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

function spotsLabel(job) {
  if (job.status === 'confirmed' || job.openSpots === 0) return 'Crew full';
  return `${plural(job.openSpots, 'spot')} open`;
}

/** Filled / open dots, e.g. ●●○ for 2 of 3 helpers. */
function SpotDots({ job }) {
  return (
    <span
      className={styles.dots}
      role="img"
      aria-label={`${job.spotsFilled} of ${job.helpersNeeded} helpers accepted`}
    >
      {Array.from({ length: job.helpersNeeded }, (_, i) => (
        <span key={i} className={i < job.spotsFilled ? styles.dotFilled : styles.dotOpen} />
      ))}
    </span>
  );
}

function JobRow({ job }) {
  const open = job.openSpots > 0;
  const to = job.isOwn ? `/my-jobs/${job.id}` : `/jobs/${job.id}`;
  const access = accessTag(job.pickup);
  return (
    <li>
      <Card
        as="article"
        padding="sm"
        className={`${styles.job} ${open ? styles.jobOpen : styles.jobFull}`}
      >
        <p className={styles.time}>{startTime(job.date)}</p>
        <div className={styles.jobMain}>
          <h3 className={styles.jobTitle}>
            <Link to={to}>{job.title}</Link>
          </h3>
          <p className={styles.jobMeta}>
            <span>
              <span aria-hidden="true">{typeIcon(job.type)} </span>
              {typeLabel(job.type)}
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {money(job.budgetPerHelper)} per helper ({perHour(job.payPerHour)})
            </span>
            {job.vehicleNeeded && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Vehicle needed</span>
              </>
            )}
            {access && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{access}</span>
              </>
            )}
          </p>
          <p className={styles.spots}>
            <SpotDots job={job} />
            <span className={open ? styles.spotsOpen : 'muted'}>{spotsLabel(job)}</span>
            {job.isOwn && <Badge tone="primary">Your job</Badge>}
          </p>
        </div>
        <Button
          to={to}
          size="sm"
          variant={open && !job.isOwn ? 'primary' : 'secondary'}
          aria-label={`${job.isOwn ? 'Manage' : 'View'} ${job.title}`}
          className={styles.jobAction}
        >
          {job.isOwn ? 'Manage' : 'View'}
        </Button>
      </Card>
    </li>
  );
}

function LoadingState() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading jobs">
      <Skeleton height={72} />
      {[0, 1].map((i) => (
        <div key={i} className="stack">
          <Skeleton width="40%" height={24} />
          <Skeleton height={84} />
          <Skeleton height={84} />
        </div>
      ))}
    </div>
  );
}

export default function MoveOutWeek() {
  const [searchParams, setSearchParams] = useSearchParams();
  const windowParam = WINDOW_OPTIONS.some((o) => o.value === searchParams.get('window'))
    ? searchParams.get('window')
    : undefined;
  const openOnly = searchParams.get('open') === '1';

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getPeakSchedule({ window: windowParam }, { signal: controller.signal })
      .then((res) => setData(res))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [windowParam, reloadKey]);

  const updateParam = useCallback(
    (key, value) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(key, value);
      else next.delete(key);
      setSearchParams(next, { replace: key === 'open' });
    },
    [searchParams, setSearchParams],
  );

  const activeKind = windowParam || data?.window.kind;
  const days = data ? data.days.filter((d) => !openOnly || d.openSpots > 0) : [];

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{data?.window.label || 'Move-out week'}</h1>
          <p className="muted">
            {data ? `${rangeLabel(data.window)} · ` : ''}
            Jobs fill fast in peak weeks. Days that still need helpers are highlighted.
          </p>
        </div>
        <Button to="/jobs" variant="secondary" size="sm">
          All jobs
        </Button>
      </header>

      <div className={styles.controls}>
        <div className="row" role="group" aria-label="Peak week">
          {WINDOW_OPTIONS.map((o) => (
            <Chip
              key={o.value}
              icon={o.icon}
              selected={activeKind === o.value}
              onClick={() => updateParam('window', o.value)}
            >
              {o.label}
            </Chip>
          ))}
        </div>
        <Chip selected={openOnly} onClick={() => updateParam('open', openOnly ? null : '1')}>
          Only days with open spots
        </Chip>
      </div>

      {loading && <LoadingState />}

      {!loading && error && (
        <EmptyState
          icon="⚠️"
          title="Couldn't load peak-week jobs"
          message={error.message}
          action={<Button onClick={() => setReloadKey((k) => k + 1)}>Try again</Button>}
        />
      )}

      {!loading && !error && data && (
        <>
          <Card className={styles.summary} aria-live="polite">
            <div className={styles.stat}>
              <strong>{data.totals.jobs}</strong>
              <span className="muted">{data.totals.jobs === 1 ? 'job' : 'jobs'}</span>
            </div>
            <div className={`${styles.stat} ${styles.statHighlight}`}>
              <strong>{data.totals.openSpots}</strong>
              <span>open {data.totals.openSpots === 1 ? 'spot' : 'spots'}</span>
            </div>
            <div className={styles.stat}>
              <strong>{data.totals.fullJobs}</strong>
              <span className="muted">crews full</span>
            </div>
            {data.window.active && (
              <Badge tone="success" icon="●">
                Happening now
              </Badge>
            )}
          </Card>

          {data.days.length === 0 ? (
            <EmptyState
              icon="📅"
              title={`No jobs posted for ${data.window.label.toLowerCase()} yet`}
              message="Posting early gives you the best pick of helpers before the rush."
              action={
                <div className="row">
                  <Button to="/post">Post a job</Button>
                  <Button to="/jobs" variant="secondary">
                    Browse all jobs
                  </Button>
                </div>
              }
            />
          ) : days.length === 0 ? (
            <EmptyState
              icon="✅"
              title="Every crew is full"
              message="All the jobs this week have their helpers. Check back, or see every job."
              action={
                <Button variant="secondary" onClick={() => updateParam('open', null)}>
                  Show all days
                </Button>
              }
            />
          ) : (
            <>
              <nav aria-label="Jump to a day" className={styles.strip}>
                <ul className={styles.stripList}>
                  {days.map((d) => (
                    <li key={d.day}>
                      <a
                        href={`#day-${d.day}`}
                        className={`${styles.stripDay} ${d.openSpots ? styles.stripDayOpen : ''}`}
                      >
                        <span className={styles.stripWeekday}>{shortWeekday(d.day)}</span>
                        <span className={styles.stripDate}>{dayOfMonth(d.day)}</span>
                        <span className={styles.stripCount}>
                          {d.openSpots ? `${d.openSpots} open` : 'Full'}
                        </span>
                        <span className="visually-hidden">, {fullDay(d.day)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              {days.map((d) => (
                <section
                  key={d.day}
                  id={`day-${d.day}`}
                  aria-labelledby={`day-${d.day}-title`}
                  className={styles.day}
                >
                  <div className={styles.dayHead}>
                    <h2 id={`day-${d.day}-title`} className={styles.dayTitle}>
                      {fullDay(d.day)}
                    </h2>
                    {d.openSpots ? (
                      <Badge tone="accent">{plural(d.openSpots, 'open spot')}</Badge>
                    ) : (
                      <Badge>All crews full</Badge>
                    )}
                  </div>
                  <ul className={styles.list}>
                    {d.jobs.map((job) => (
                      <JobRow key={job.id} job={job} />
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
