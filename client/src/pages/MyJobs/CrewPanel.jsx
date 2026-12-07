import { useEffect, useState } from 'react';
import { getJobCrew } from '../../api/jobs';
import { Button, Skeleton, StarRating } from '../../components/ui';
import { money } from '../Jobs/jobFormat';
import PersonLink from './PersonLink';
import { VEHICLE_LABELS, formatTime } from './myJobsFormat';
import styles from './CrewPanel.module.css';

/**
 * Crew for a job, shown to accepted helpers on /jobs/:id (under the StatusTimeline).
 *   <CrewPanel job={job} />
 * Renders nothing for people who aren't on the job.
 */
export default function CrewPanel({ job }) {
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    getJobCrew(job.id, { signal: controller.signal })
      .then((crew) => setState({ status: 'ready', crew }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: 'error', message: err.message });
      });
    return () => controller.abort();
  }, [job.id, job.status]);

  if (state.status === 'loading') {
    return (
      <div className={styles.panel} aria-busy="true">
        <Skeleton lines={2} />
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <p className={styles.small} role="status">
        We couldn&apos;t load the crew right now.
      </p>
    );
  }

  const { crew } = state;
  const owesPosterReview =
    job.status === 'completed' &&
    crew.viewerRole === 'helper' &&
    crew.poster &&
    !crew.reviewedByMe.includes(crew.poster.id);

  let statusNote = null;
  if (job.status === 'confirmed') statusNote = 'The crew is set. See you on move day!';
  if (job.status === 'in_progress') {
    statusNote = `In progress${job.startedAt ? ` since ${formatTime(job.startedAt)}` : ''}.`;
  }
  if (job.status === 'completed') statusNote = 'This job is complete. Thanks for helping!';

  return (
    <div className={styles.panel}>
      {statusNote && <p className={styles.note}>{statusNote}</p>}

      <h3 className={styles.heading}>Poster</h3>
      <PersonLink person={crew.poster}>
        <StarRating
          value={crew.poster?.ratingAsPoster.avg}
          count={crew.poster?.ratingAsPoster.count}
          size="sm"
        />
      </PersonLink>

      <h3 className={styles.heading}>
        Crew ({crew.helpers.length} of {job.helpersNeeded})
      </h3>
      <ul className={styles.list}>
        {crew.helpers.map((helper) => (
          <li key={helper.id}>
            <PersonLink person={helper} size="sm">
              <StarRating
                value={helper.ratingAsHelper.avg}
                count={helper.ratingAsHelper.count}
                size="sm"
              />
              {helper.vehicle !== 'none' && <span>· {VEHICLE_LABELS[helper.vehicle]}</span>}
              {helper.price !== undefined && <span>· Your price: {money(helper.price)}</span>}
            </PersonLink>
          </li>
        ))}
      </ul>

      {owesPosterReview && (
        <Button to={`/my-jobs/${job.id}/review`} fullWidth>
          Rate your poster
        </Button>
      )}
    </div>
  );
}
