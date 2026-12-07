import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  StarRating,
  StatusTimeline,
} from '../../components/ui';
import CrewPanel from '../MyJobs/CrewPanel';
import WithdrawButton from './WithdrawButton';
import useJob from './useJob';
import {
  OFFER_STATUS,
  accessTag,
  formatWindow,
  money,
  perHour,
  plural,
  typeIcon,
  typeLabel,
} from './jobFormat';
import styles from './JobDetail.module.css';

export function BackLink({ fallback = '/jobs', fallbackLabel = 'Back to results' }) {
  const { state } = useLocation();
  return (
    <Link to={state?.backTo || fallback} className={styles.back}>
      <span aria-hidden="true">←</span> {state?.backLabel || fallbackLabel}
    </Link>
  );
}

function placeLine(place) {
  const access = accessTag(place);
  return access ? `${place.address} (${access})` : place.address;
}

function Gallery({ photos, title }) {
  const [openIndex, setOpenIndex] = useState(null);
  if (!photos?.length) return null;
  return (
    <section aria-labelledby="photos-heading">
      <h2 id="photos-heading" className={styles.sectionTitle}>
        Photos
      </h2>
      <ul className={styles.gallery}>
        {photos.map((src, i) => (
          <li key={src}>
            <button type="button" className={styles.thumb} onClick={() => setOpenIndex(i)}>
              <img src={src} alt={`${title}, photo ${i + 1} of ${photos.length}`} loading="lazy" />
              <span className="visually-hidden">Enlarge photo {i + 1}</span>
            </button>
          </li>
        ))}
      </ul>
      <Modal
        open={openIndex !== null}
        onClose={() => setOpenIndex(null)}
        title={`Photo ${(openIndex ?? 0) + 1} of ${photos.length}`}
        size="lg"
        footer={
          photos.length > 1 && (
            <>
              <Button
                variant="secondary"
                onClick={() => setOpenIndex((i) => (i - 1 + photos.length) % photos.length)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                onClick={() => setOpenIndex((i) => (i + 1) % photos.length)}
              >
                Next
              </Button>
            </>
          )
        }
      >
        {openIndex !== null && (
          <img
            src={photos[openIndex]}
            alt={`${title}, photo ${openIndex + 1} of ${photos.length}`}
            className={styles.bigPhoto}
          />
        )}
      </Modal>
    </section>
  );
}

/** The right-hand card: price + whatever the viewer can do next. */
function ActionCard({ job, onOfferChange }) {
  const { state: navState } = useLocation(); // keep "Back to results" working through apply
  const offer = job.myOffer && job.myOffer.status !== 'withdrawn' ? job.myOffer : null;
  const spotsLeft = job.helpersNeeded - job.spotsFilled;

  let actions;
  if (job.isOwner) {
    actions = (
      <>
        <p className={styles.note}>This is your job.</p>
        <Button to={`/my-jobs/${job.id}`} fullWidth>
          Manage this job
        </Button>
      </>
    );
  } else if (offer) {
    const status = OFFER_STATUS[offer.status];
    actions = (
      <>
        <div className={styles.offerStatus}>
          <span>Your application</span>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className={styles.note}>
          You {offer.isCounterOffer ? 'proposed' : 'applied at'}{' '}
          <strong>{money(offer.price)}</strong>
          {offer.isCounterOffer ? ' per helper.' : '.'}
        </p>
        {offer.status === 'pending' && (
          <>
            <p className={styles.reassure}>
              You won&apos;t be charged or committed until the poster accepts.
            </p>
            <WithdrawButton
              offerId={offer.id}
              fullWidth
              onWithdrawn={(updated) => onOfferChange(updated)}
            />
          </>
        )}
        {offer.status === 'accepted' && (
          <p className={styles.note}>You&apos;re on the crew. See you on move day!</p>
        )}
        {offer.status === 'declined' && (
          <p className={styles.note}>The poster went with other helpers this time.</p>
        )}
      </>
    );
  } else if (job.status !== 'open') {
    actions = <p className={styles.note}>This job is no longer taking applications.</p>;
  } else {
    actions = (
      <>
        <Button to={`/jobs/${job.id}/apply`} state={navState} fullWidth size="lg">
          Apply at {money(job.budgetPerHelper)}
        </Button>
        <Button
          to={`/jobs/${job.id}/apply?mode=propose`}
          state={navState}
          variant="secondary"
          fullWidth
        >
          Propose a different price
        </Button>
        <p className={styles.reassure}>
          You won&apos;t be charged or committed until the poster accepts.
        </p>
      </>
    );
  }

  return (
    <Card padding="lg" className={styles.actionCard}>
      <p className={styles.bigPrice}>
        {money(job.budgetPerHelper)} <span className={styles.priceUnit}>per helper</span>
      </p>
      <p className="muted">About {perHour(job.payPerHour)}</p>
      <div className={styles.spots}>
        <div className={styles.spotsBar} aria-hidden="true">
          <span style={{ width: `${(job.spotsFilled / job.helpersNeeded) * 100}%` }} />
        </div>
        <p className={styles.spotsText}>
          {job.spotsFilled} of {job.helpersNeeded} spots filled
          {job.status === 'open' && spotsLeft > 0 && ` · ${spotsLeft} left`}
        </p>
      </div>
      <div className={styles.actions}>{actions}</div>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div className="stack">
      <Skeleton width="60%" height={32} />
      <Skeleton width="40%" />
      <Card>
        <Skeleton lines={5} />
      </Card>
    </div>
  );
}

export default function JobDetail() {
  const { id } = useParams();
  const { status, job, error, setJob, reload } = useJob(id);

  let content;
  if (status === 'loading') {
    content = <DetailSkeleton />;
  } else if (status === 'error') {
    const missing = error.status === 404 || error.status === 400;
    content = (
      <EmptyState
        icon={missing ? '🔍' : '⚠️'}
        title={missing ? 'Job not found' : "We couldn't load this job"}
        message={missing ? 'It may have been removed. Try another job.' : error.message}
        action={
          missing ? (
            <Button to="/jobs">Find jobs</Button>
          ) : (
            <Button onClick={reload}>Try again</Button>
          )
        }
      />
    );
  } else {
    const onCrew = job.myOffer?.status === 'accepted';
    const rows = [
      {
        label: 'When',
        value: `${formatWindow(job)} (about ${plural(job.estimatedHours, 'hour')})`,
      },
      { label: 'From', value: placeLine(job.pickup) },
      { label: 'To', value: placeLine(job.dropoff) },
      {
        label: 'Items',
        value: job.items.length
          ? job.items.map((i) => (i.quantity > 1 ? `${i.quantity} × ${i.name}` : i.name)).join(', ')
          : 'Not listed',
      },
      {
        label: 'Needs',
        value: [
          plural(job.helpersNeeded, 'helper'),
          job.vehicleNeeded ? 'a vehicle (car or truck)' : null,
        ]
          .filter(Boolean)
          .join(' with '),
      },
    ];

    content = (
      <div className={styles.layout}>
        <div className={styles.main}>
          <header className={styles.header}>
            <div className={styles.tags}>
              <Badge tone="primary" icon={typeIcon(job.type)}>
                {typeLabel(job.type)}
              </Badge>
              {job.vehicleNeeded && (
                <Badge tone="accent" icon="🚗">
                  Vehicle needed
                </Badge>
              )}
              {job.status !== 'open' && (
                <Badge tone="neutral">{job.status.replace('_', ' ')}</Badge>
              )}
            </div>
            <h1 className={styles.title}>{job.title}</h1>
            {job.poster && (
              <p className={styles.poster}>
                <Avatar src={job.poster.avatarUrl} name={job.poster.name} size="sm" />
                <span>
                  Posted by <Link to={`/users/${job.poster.id}`}>{job.poster.name}</Link>
                </span>
                <StarRating
                  value={job.poster.ratingAsPoster?.avg}
                  count={job.poster.ratingAsPoster?.count}
                  size="sm"
                />
                <span className="muted">· {plural(job.poster.jobsPosted ?? 0, 'job')} posted</span>
              </p>
            )}
          </header>

          {(onCrew || job.isOwner) && (
            <Card>
              <h2 className={styles.sectionTitle}>Job status</h2>
              <StatusTimeline status={job.status} />
              {onCrew && <CrewPanel job={job} />}
            </Card>
          )}

          <Card>
            <dl className={styles.rows}>
              {rows.map((row) => (
                <div key={row.label} className={styles.row}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {job.notes && (
            <section aria-labelledby="notes-heading">
              <h2 id="notes-heading" className={styles.sectionTitle}>
                Notes from the poster
              </h2>
              <p className={styles.notes}>{job.notes}</p>
            </section>
          )}

          <Gallery photos={job.photos} title={job.title} />
        </div>

        <aside className={styles.side} aria-label="Price and apply">
          <ActionCard
            job={job}
            onOfferChange={(offer) => setJob((j) => ({ ...j, myOffer: offer }))}
          />
          {job.status === 'open' && !job.isOwner && (
            <p className={styles.fillNote}>
              The job fills automatically once {plural(job.helpersNeeded, 'helper')}{' '}
              {job.helpersNeeded === 1 ? 'is' : 'are'} accepted.
            </p>
          )}
        </aside>
      </div>
    );
  }

  return (
    <div className="container page">
      <BackLink />
      {content}
    </div>
  );
}
