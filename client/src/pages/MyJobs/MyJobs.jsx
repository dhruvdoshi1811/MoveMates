import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyPostedJobs } from '../../api/jobs';
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui';
import { formatWindow, money, plural, typeIcon } from '../Jobs/jobFormat';
import { JOB_STATUS, STATUS_SECTIONS } from './myJobsFormat';
import styles from './MyJobs.module.css';

function JobRow({ job }) {
  const status = JOB_STATUS[job.status];
  let progress;
  if (job.status === 'open') {
    progress = (
      <>
        <strong>
          {job.spotsFilled} of {job.helpersNeeded}
        </strong>{' '}
        helpers accepted · {plural(job.applicantCount, 'new applicant')}
      </>
    );
  } else if (job.status !== 'cancelled') {
    progress = <>Crew of {job.spotsFilled}</>;
  }

  return (
    <Card as="article" className={styles.card}>
      <div className={styles.top}>
        <h3 className={styles.jobTitle}>
          <span aria-hidden="true">{typeIcon(job.type)} </span>
          <Link to={`/my-jobs/${job.id}`}>{job.title}</Link>
        </h3>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      <p className={styles.meta}>
        {formatWindow(job)} · {money(job.budgetPerHelper)} per helper
      </p>
      <div className={styles.bottom}>
        {progress && <p className={styles.progress}>{progress}</p>}
        {job.status === 'open' && job.applicantCount > 0 && (
          <Badge tone="accent">Review applicants</Badge>
        )}
        <Button to={`/my-jobs/${job.id}`} size="sm" variant="secondary" className={styles.manage}>
          {job.status === 'completed' ? 'View' : 'Manage'}
        </Button>
      </div>
    </Card>
  );
}

export default function MyJobs() {
  const [state, setState] = useState({ status: 'loading' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    getMyPostedJobs({ signal: controller.signal })
      .then((data) => setState({ status: 'ready', ...data }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: 'error', message: err.message });
      });
    return () => controller.abort();
  }, [tick]);

  let content;
  if (state.status === 'loading') {
    content = (
      <div className={styles.list} aria-busy="true">
        {[1, 2, 3].map((n) => (
          <Card key={n}>
            <Skeleton width="55%" height={22} />
            <Skeleton lines={2} />
          </Card>
        ))}
      </div>
    );
  } else if (state.status === 'error') {
    content = (
      <EmptyState
        icon="⚠️"
        title="We couldn't load your jobs"
        message={state.message}
        action={<Button onClick={() => setTick((n) => n + 1)}>Try again</Button>}
      />
    );
  } else if (!state.total) {
    content = (
      <EmptyState
        icon="📦"
        title="You haven't posted any jobs yet"
        message="Post a job in three quick steps and students nearby can apply to help."
        action={<Button to="/post">Post a job</Button>}
      />
    );
  } else {
    content = STATUS_SECTIONS.filter((s) => state.groups[s.status]?.length).map((section) => (
      <section
        key={section.status}
        aria-labelledby={`section-${section.status}`}
        className={styles.section}
      >
        <h2 id={`section-${section.status}`} className={styles.sectionTitle}>
          {section.title}
          <span className={styles.count}>{state.groups[section.status].length}</span>
        </h2>
        <ul className={styles.list}>
          {state.groups[section.status].map((job) => (
            <li key={job.id}>
              <JobRow job={job} />
            </li>
          ))}
        </ul>
      </section>
    ));
  }

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <h1>My jobs</h1>
        <Button to="/post" icon="＋">
          Post a job
        </Button>
      </header>
      {content}
    </div>
  );
}
