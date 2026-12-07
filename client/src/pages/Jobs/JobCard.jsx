import { Link } from 'react-router-dom';
import { Badge, Button, Card, StarRating } from '../../components/ui';
import { accessTag, formatWindow, money, perHour, plural, typeIcon, typeLabel } from './jobFormat';
import styles from './JobCard.module.css';

/** One job in the feed. `linkState` is passed to the detail page (to get back to the results). */
export default function JobCard({ job, linkState, compact = false }) {
  const to = `/jobs/${job.id}`;
  const access = accessTag(job.pickup);
  return (
    <Card
      as="article"
      padding={compact ? 'sm' : 'md'}
      interactive={!compact}
      className={styles.card}
    >
      <div className={styles.top}>
        <h3 className={styles.title}>
          <Link to={to} state={linkState} className={styles.titleLink}>
            {job.title}
          </Link>
        </h3>
        <p className={styles.price}>
          <strong>{money(job.budgetPerHelper)}</strong>
          <span className={styles.perHelper}> per helper</span>
        </p>
      </div>

      <p className={styles.meta}>
        <span>{formatWindow(job)}</span>
        <span aria-hidden="true"> · </span>
        <span>
          {job.spotsFilled
            ? `${job.spotsFilled} of ${job.helpersNeeded} helpers`
            : plural(job.helpersNeeded, 'helper')}
        </span>
        {job.distanceMiles !== undefined && (
          <>
            <span aria-hidden="true"> · </span>
            <span>{job.distanceMiles} mi away</span>
          </>
        )}
        {job.poster && (
          <>
            <span aria-hidden="true"> · </span>
            <span className={styles.rating}>
              <span className="visually-hidden">Poster rating: </span>
              <StarRating
                value={job.poster.ratingAsPoster?.avg}
                count={job.poster.ratingAsPoster?.count}
                size="sm"
              />
            </span>
          </>
        )}
      </p>

      {!compact && (
        <div className={styles.bottom}>
          <div className={styles.tags}>
            <Badge tone="primary" icon={typeIcon(job.type)}>
              {typeLabel(job.type)}
            </Badge>
            {job.vehicleNeeded && (
              <Badge tone="accent" icon="🚗">
                Vehicle needed
              </Badge>
            )}
            {access && <Badge>{access}</Badge>}
            <Badge>{perHour(job.payPerHour)}</Badge>
          </div>
          <Button
            to={to}
            state={linkState}
            size="sm"
            variant="secondary"
            aria-label={`View ${job.title}`}
          >
            View
          </Button>
        </div>
      )}
    </Card>
  );
}
