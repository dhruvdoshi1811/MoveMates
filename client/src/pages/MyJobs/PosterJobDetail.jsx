import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { cancelJob, completeJob, getJobCrew, getJobOffers, startJob } from '../../api/jobs';
import { acceptOffer, declineOffer } from '../../api/offers';
import Checkbox from '../../components/forms/Checkbox';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  StatusTimeline,
  useToast,
} from '../../components/ui';
import { BackLink } from '../Jobs/JobDetail';
import useJob from '../Jobs/useJob';
import { formatWindow, money, plural, typeIcon, typeLabel } from '../Jobs/jobFormat';
import ApplicantCard from './ApplicantCard';
import EditJobModal from './EditJobModal';
import { JOB_STATUS, formatTime } from './myJobsFormat';
import styles from './PosterJobDetail.module.css';

const CHECKLIST = [
  'Share the exact address, unit number and parking spot with your crew',
  'Have boxes packed and labeled before helpers arrive',
  'Clear a path and prop doors open',
  'Agree on how you will pay each helper (cash, Venmo, Zelle…)',
];

/** Confirm-then-run button for the big status actions. */
function ConfirmAction({ label, title, body, confirmLabel, variant = 'primary', onConfirm, size }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // toast already shown by the caller
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant={variant === 'danger' ? 'secondary' : variant}
        size={size}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={title}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Not now
            </Button>
            <Button variant={variant} onClick={run} loading={busy}>
              {confirmLabel}
            </Button>
          </>
        }
      >
        {body}
      </Modal>
    </>
  );
}

function ReportIssue({ job }) {
  const [open, setOpen] = useState(false);
  const subject = encodeURIComponent(`MoveMates issue: ${job.title}`);
  const body = encodeURIComponent(
    `Job: ${job.title}\nJob link: ${window.location.origin}/jobs/${job.id}\n\nWhat happened:\n`,
  );
  return (
    <>
      <p className={styles.small}>
        Something wrong?{' '}
        <button type="button" className={styles.linkButton} onClick={() => setOpen(true)}>
          Report an issue
        </button>
      </p>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Report an issue"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button to={`mailto:?subject=${subject}&body=${body}`}>Write an email</Button>
          </>
        }
      >
        <div className="stack">
          <p>
            <strong>If anyone is hurt or in danger, call 911 first.</strong>
          </p>
          <p>
            For anything else (a no-show, damage, a disagreement about pay), write down what
            happened while it&apos;s fresh. We&apos;ll open an email draft with the job details
            filled in so you can send it to whoever needs to know.
          </p>
          <p className={styles.small}>
            MoveMates is a course project; posters and helpers are responsible for items and safety.
          </p>
        </div>
      </Modal>
    </>
  );
}

function CrewList({ crew, job }) {
  if (!crew.length) return null;
  return (
    <ul className={styles.cards}>
      {crew.map((offer) => (
        <li key={offer.id}>
          <ApplicantCard offer={offer} job={job} spotsLeft={0} />
        </li>
      ))}
    </ul>
  );
}

function PageSkeleton() {
  return (
    <div className="stack">
      <Skeleton width="60%" height={32} />
      <Card>
        <Skeleton lines={3} />
      </Card>
      <Card>
        <Skeleton lines={4} />
      </Card>
    </div>
  );
}

export default function PosterJobDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { status, job, error, setJob, reload } = useJob(id);
  const [offers, setOffers] = useState({ status: 'loading', items: [] });
  const [reviewed, setReviewed] = useState(null); // ids the poster already reviewed
  const [editing, setEditing] = useState(false);
  const [checked, setChecked] = useState({});
  const [starting, setStarting] = useState(false);

  const isOwner = job?.isOwner;
  const loadOffers = useCallback(
    (signal) =>
      getJobOffers(id, { signal })
        .then((data) => setOffers({ status: 'ready', items: data.items }))
        .catch((err) => {
          if (err.name !== 'AbortError')
            setOffers({ status: 'error', items: [], message: err.message });
        }),
    [id],
  );

  useEffect(() => {
    if (!isOwner) return undefined;
    const controller = new AbortController();
    loadOffers(controller.signal);
    return () => controller.abort();
  }, [isOwner, loadOffers]);

  // On completed jobs, find out whether the poster still owes reviews.
  useEffect(() => {
    if (!isOwner || job?.status !== 'completed') return undefined;
    const controller = new AbortController();
    getJobCrew(id, { signal: controller.signal })
      .then((crew) => setReviewed(crew.reviewedByMe))
      .catch(() => {});
    return () => controller.abort();
  }, [id, isOwner, job?.status]);

  if (status === 'loading') {
    return (
      <div className="container page">
        <PageSkeleton />
      </div>
    );
  }
  if (status === 'error') {
    const missing = error.status === 404 || error.status === 400;
    return (
      <div className="container page">
        <EmptyState
          icon={missing ? '🔍' : '⚠️'}
          title={missing ? 'Job not found' : "We couldn't load this job"}
          message={missing ? 'It may have been removed.' : error.message}
          action={
            missing ? (
              <Button to="/my-jobs">My jobs</Button>
            ) : (
              <Button onClick={reload}>Try again</Button>
            )
          }
        />
      </div>
    );
  }
  if (!job.isOwner) return <Navigate to={`/jobs/${job.id}`} replace />;

  const mergeJob = (patch) =>
    setJob((j) => ({
      ...j,
      ...patch,
      spotsFilled: (patch.acceptedHelpers ?? j.acceptedHelpers).length,
    }));

  async function handleAccept(offer) {
    try {
      const res = await acceptOffer(offer.id);
      mergeJob({ status: res.job.status, acceptedHelpers: res.job.acceptedHelpers });
      toast.success(
        res.job.status === 'confirmed'
          ? 'Crew complete! The job is confirmed and the other applicants were notified.'
          : `${offer.helper.name} is on your crew.`,
      );
    } catch (err) {
      toast.error(err.message);
      throw err;
    } finally {
      loadOffers();
    }
  }

  async function handleDecline(offer) {
    try {
      await declineOffer(offer.id);
      toast.info(`${offer.helper.name} was declined.`);
    } catch (err) {
      toast.error(err.message);
      throw err;
    } finally {
      loadOffers();
    }
  }

  const runTransition = (fn, success) => async () => {
    try {
      const updated = await fn(job.id);
      mergeJob({
        status: updated.status,
        startedAt: updated.startedAt,
        completedAt: updated.completedAt,
        acceptedHelpers: updated.acceptedHelpers,
      });
      toast.success(success);
    } catch (err) {
      toast.error(err.message);
      reload();
      throw err;
    }
  };

  async function handleStart() {
    setStarting(true);
    try {
      await runTransition(startJob, 'Job started. Have a smooth move!')();
    } catch {
      // toast already shown
    } finally {
      setStarting(false);
    }
  }

  const handleCancel = runTransition(
    cancelJob,
    'Job cancelled. Applicants and crew were notified.',
  );

  const pending = offers.items.filter((o) => o.status === 'pending');
  const crew = offers.items.filter((o) => o.status === 'accepted');
  const spotsLeft = job.helpersNeeded - job.spotsFilled;
  const jobStatus = JOB_STATUS[job.status];
  const reviewsLeft =
    reviewed === null ? null : crew.filter((o) => !reviewed.includes(o.helper.id)).length;

  const cancelAction = ['open', 'confirmed'].includes(job.status) && (
    <ConfirmAction
      label="Cancel job"
      title="Cancel this job?"
      body="Everyone who applied and anyone on your crew will be notified. This can't be undone."
      confirmLabel="Cancel job"
      variant="danger"
      size="sm"
      onConfirm={handleCancel}
    />
  );

  let panel;
  if (job.status === 'open') {
    let applicants;
    if (offers.status === 'loading') {
      applicants = (
        <Card>
          <Skeleton lines={3} />
        </Card>
      );
    } else if (offers.status === 'error') {
      applicants = (
        <EmptyState
          icon="⚠️"
          title="We couldn't load applicants"
          message={offers.message}
          action={<Button onClick={() => loadOffers()}>Try again</Button>}
        />
      );
    } else if (!pending.length) {
      applicants = (
        <EmptyState
          icon="📨"
          title={crew.length ? 'No other applicants right now' : 'No applicants yet'}
          message="We'll notify you as soon as a helper applies. Jobs with photos and a fair price fill fastest."
        />
      );
    } else {
      applicants = (
        <ul className={styles.cards}>
          {pending.map((offer) => (
            <li key={offer.id}>
              <ApplicantCard
                offer={offer}
                job={job}
                spotsLeft={spotsLeft}
                onAccept={handleAccept}
                onDecline={handleDecline}
              />
            </li>
          ))}
        </ul>
      );
    }

    panel = (
      <>
        <Card className={styles.statusCard}>
          <p className={styles.statusLine} role="status">
            <strong>Status: Open</strong> · {job.spotsFilled} of {job.helpersNeeded} helpers
            accepted · {plural(pending.length, 'applicant')}
          </p>
          <p className={styles.small}>
            The job fills automatically once {plural(job.helpersNeeded, 'helper')}{' '}
            {job.helpersNeeded === 1 ? 'is' : 'are'} accepted.
          </p>
          <div className={styles.inlineActions}>
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              Edit job
            </Button>
            {cancelAction}
          </div>
        </Card>

        {crew.length > 0 && (
          <section aria-labelledby="crew-heading">
            <h2 id="crew-heading" className={styles.sectionTitle}>
              Accepted so far ({crew.length} of {job.helpersNeeded})
            </h2>
            <CrewList crew={crew} job={job} />
          </section>
        )}

        <section aria-labelledby="applicants-heading">
          <h2 id="applicants-heading" className={styles.sectionTitle}>
            Applicants
          </h2>
          {applicants}
        </section>
      </>
    );
  } else if (job.status === 'confirmed') {
    panel = (
      <>
        <section aria-labelledby="crew-heading">
          <h2 id="crew-heading" className={styles.sectionTitle}>
            Your crew ({job.spotsFilled} of {job.helpersNeeded} filled)
          </h2>
          <p className={styles.small}>Remaining applicants were notified automatically.</p>
          <CrewList crew={crew} job={job} />
        </section>

        <Card>
          <h2 className={styles.sectionTitle}>Job-day checklist</h2>
          <div className={styles.checklist}>
            {CHECKLIST.map((item) => (
              <Checkbox
                key={item}
                label={item}
                checked={Boolean(checked[item])}
                onChange={(v) => setChecked((c) => ({ ...c, [item]: v }))}
              />
            ))}
          </div>
        </Card>

        <Card className={styles.statusCard}>
          <p className={styles.statusLine}>
            When your helpers arrive, start the job so everyone sees it&apos;s underway.
          </p>
          <div className={styles.inlineActions}>
            <Button loading={starting} onClick={handleStart}>
              Start job (helpers arrived)
            </Button>
            {cancelAction}
          </div>
        </Card>
      </>
    );
  } else if (job.status === 'in_progress') {
    panel = (
      <>
        <Card className={styles.statusCard}>
          <p className={styles.statusLine} role="status">
            <strong>In progress</strong>
            {job.startedAt && <> since {formatTime(job.startedAt)}</>}
          </p>
          <div className={styles.inlineActions}>
            <ConfirmAction
              label="Mark job complete"
              title="Mark this job complete?"
              body="Do this once everything is moved and you've paid your crew. Everyone will be asked to leave a review."
              confirmLabel="Mark complete"
              onConfirm={runTransition(completeJob, 'Job complete! Now rate your crew.')}
            />
          </div>
          <ReportIssue job={job} />
        </Card>
        <section aria-labelledby="crew-heading">
          <h2 id="crew-heading" className={styles.sectionTitle}>
            Your crew
          </h2>
          <CrewList crew={crew} job={job} />
        </section>
      </>
    );
  } else if (job.status === 'completed') {
    panel = (
      <>
        <Card className={styles.statusCard}>
          <p className={styles.statusLine} role="status">
            <strong>Completed</strong>
            {job.completedAt && (
              <>
                {' '}
                on{' '}
                {new Date(job.completedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}
              </>
            )}
          </p>
          {reviewsLeft === 0 ? (
            <p className={styles.small}>Thanks for reviewing your crew!</p>
          ) : (
            <>
              <p className={styles.small}>
                Reviews help other students pick great helpers. It takes a minute.
              </p>
              <div className={styles.inlineActions}>
                <Button to={`/my-jobs/${job.id}/review`}>Rate your crew</Button>
              </div>
            </>
          )}
        </Card>
        <section aria-labelledby="crew-heading">
          <h2 id="crew-heading" className={styles.sectionTitle}>
            Your crew
          </h2>
          <CrewList crew={crew} job={job} />
        </section>
      </>
    );
  } else {
    panel = (
      <Card>
        <p className={styles.statusLine}>You cancelled this job. Applicants were notified.</p>
        <div className={styles.inlineActions}>
          <Button to="/post" variant="secondary">
            Post a new job
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className={`container page ${styles.page}`}>
      <BackLink fallback="/my-jobs" fallbackLabel="Back to my jobs" />
      <header className={styles.header}>
        <div className={styles.tags}>
          <Badge tone="primary" icon={typeIcon(job.type)}>
            {typeLabel(job.type)}
          </Badge>
          <Badge tone={jobStatus.tone}>{jobStatus.label}</Badge>
        </div>
        <h1 className={styles.title}>{job.title}</h1>
        <p className={styles.summary}>
          {formatWindow(job)} · {money(job.budgetPerHelper)} per helper ·{' '}
          {plural(job.helpersNeeded, 'helper')}
        </p>
        <p className={styles.summary}>
          {job.pickup.address} <span aria-hidden="true">→</span>
          <span className="visually-hidden">to</span> {job.dropoff.address}
        </p>
        <Link to={`/jobs/${job.id}`} className={styles.small}>
          See the listing as helpers see it
        </Link>
      </header>

      <Card>
        <StatusTimeline status={job.status} />
      </Card>

      {panel}

      {editing && (
        <EditJobModal
          job={job}
          open={editing}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setEditing(false);
            // PATCH returns `poster` as a bare id; keep the summary we already have.
            const { poster: _poster, ...changes } = updated;
            setJob((j) => ({
              ...j,
              ...changes,
              spotsFilled: updated.acceptedHelpers.length,
              payPerHour: updated.budgetPerHelper / updated.estimatedHours,
            }));
          }}
        />
      )}
    </div>
  );
}
