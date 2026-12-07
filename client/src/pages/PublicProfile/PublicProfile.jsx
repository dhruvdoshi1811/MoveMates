import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getUserReviews } from '../../api/reviews';
import { getUser } from '../../api/users';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton, StarRating } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { money } from '../Jobs/jobFormat';
import {
  DAY_LABELS,
  SKILL_LABELS,
  VEHICLE_LABELS,
  formatMonth,
  timeAgo,
} from '../MyJobs/myJobsFormat';
import styles from './PublicProfile.module.css';

const REVIEW_PAGE = 10;
const ROLE_LABELS = {
  poster: 'Gets help moving',
  helper: 'Helps others move',
  both: 'Gets help and helps others',
};

function ReviewItem({ review }) {
  return (
    <li className={styles.review}>
      <div className={styles.reviewTop}>
        <span className={styles.reviewer}>
          <Avatar src={review.reviewer?.avatarUrl} name={review.reviewer?.name} size="sm" />
          {review.reviewer ? (
            <Link to={`/users/${review.reviewer.id}`}>{review.reviewer.name}</Link>
          ) : (
            'Former user'
          )}
        </span>
        <span className={styles.reviewMeta}>
          <span className={styles.stars} aria-label={`${review.rating} out of 5 stars`}>
            {'★'.repeat(review.rating)}
            <span className={styles.starsOff}>{'★'.repeat(5 - review.rating)}</span>
          </span>
          <span className="muted">{timeAgo(review.createdAt)}</span>
        </span>
      </div>
      <p className={styles.reviewContext}>
        {review.direction === 'poster_to_helper' ? 'As a helper' : 'As a poster'}
        {review.job && <> · {review.job.title}</>}
      </p>
      {review.comment && <p className={styles.comment}>{review.comment}</p>}
    </li>
  );
}

function Reviews({ userId }) {
  const [state, setState] = useState({ status: 'loading', items: [], total: 0, page: 1 });
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', items: [], total: 0, page: 1 });
    getUserReviews(userId, { page: 1, pageSize: REVIEW_PAGE }, { signal: controller.signal })
      .then((data) => setState({ status: 'ready', items: data.items, total: data.total, page: 1 }))
      .catch((err) => {
        if (err.name !== 'AbortError')
          setState((s) => ({ ...s, status: 'error', message: err.message }));
      });
    return () => controller.abort();
  }, [userId]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const page = state.page + 1;
      const data = await getUserReviews(userId, { page, pageSize: REVIEW_PAGE });
      setState((s) => ({ ...s, items: [...s.items, ...data.items], total: data.total, page }));
    } catch (err) {
      setState((s) => ({ ...s, moreError: err.message }));
    } finally {
      setLoadingMore(false);
    }
  }

  let body;
  if (state.status === 'loading') body = <Skeleton lines={4} />;
  else if (state.status === 'error') body = <p className="muted">{state.message}</p>;
  else if (!state.items.length) {
    body = <p className="muted">No reviews yet. Reviews appear here after completed jobs.</p>;
  } else {
    body = (
      <>
        <ul className={styles.reviews}>
          {state.items.map((r) => (
            <ReviewItem key={r.id} review={r} />
          ))}
        </ul>
        {state.moreError && (
          <p className="muted" role="alert">
            {state.moreError}
          </p>
        )}
        {state.items.length < state.total && (
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            Show more reviews
          </Button>
        )}
      </>
    );
  }

  return (
    <Card as="section" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className={styles.sectionTitle}>
        Reviews{state.total > 0 && <span className="muted"> ({state.total})</span>}
      </h2>
      {body}
    </Card>
  );
}

export default function PublicProfile() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const [state, setState] = useState({ status: 'loading' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: 'loading' });
    getUser(id)
      .then((user) => active && setState({ status: 'ready', user }))
      .catch((error) => active && setState({ status: 'error', error }));
    return () => {
      active = false;
    };
  }, [id, tick]);

  if (state.status === 'loading') {
    return (
      <div className={`container page ${styles.page}`}>
        <Card>
          <div className={styles.hero}>
            <Skeleton width={96} height={96} radius="50%" />
            <div className={`stack ${styles.grow}`}>
              <Skeleton width="50%" height={28} />
              <Skeleton width="70%" />
            </div>
          </div>
        </Card>
      </div>
    );
  }
  if (state.status === 'error') {
    const missing = [400, 404].includes(state.error.status);
    return (
      <div className={`container page ${styles.page}`}>
        <EmptyState
          icon={missing ? '🔍' : '⚠️'}
          title={missing ? 'Profile not found' : "We couldn't load this profile"}
          message={missing ? 'This account may no longer exist.' : state.error.message}
          action={
            missing ? (
              <Button to="/jobs">Find jobs</Button>
            ) : (
              <Button onClick={() => setTick((n) => n + 1)}>Try again</Button>
            )
          }
        />
      </div>
    );
  }

  const { user } = state;
  const isMe = me?.id === user.id;
  const hp = user.helperProfile || {};
  const showsHelper = user.role !== 'poster';
  const days = (hp.availability?.days || []).map((d) => DAY_LABELS[d]).join(', ');

  return (
    <div className={`container page ${styles.page}`}>
      <Card className={styles.heroCard}>
        <div className={styles.hero}>
          <Avatar src={user.avatarUrl} name={user.name} size="xl" />
          <div className={styles.heroText}>
            <h1 className={styles.name}>{user.name}</h1>
            <p className="muted">
              {ROLE_LABELS[user.role]} · Member since {formatMonth(user.createdAt)}
            </p>
            {isMe && (
              <Button to="/profile/edit" variant="secondary" size="sm">
                Edit profile
              </Button>
            )}
          </div>
        </div>

        <dl className={styles.stats}>
          <div>
            <dt>As a helper</dt>
            <dd>
              <StarRating value={user.ratingAsHelper?.avg} count={user.ratingAsHelper?.count} />
            </dd>
          </div>
          <div>
            <dt>As a poster</dt>
            <dd>
              <StarRating value={user.ratingAsPoster?.avg} count={user.ratingAsPoster?.count} />
            </dd>
          </div>
          <div>
            <dt>Jobs completed</dt>
            <dd className={styles.statNumber}>{user.jobsCompleted || 0}</dd>
          </div>
        </dl>
      </Card>

      {showsHelper && (
        <Card as="section" aria-labelledby="helper-heading">
          <h2 id="helper-heading" className={styles.sectionTitle}>
            Helper details
          </h2>
          {hp.bio && <p className={styles.bio}>{hp.bio}</p>}
          <dl className={styles.details}>
            <div>
              <dt>Skills</dt>
              <dd>
                {hp.skills?.length ? (
                  <span className={styles.badges}>
                    {hp.skills.map((s) => (
                      <Badge key={s} tone="primary">
                        {SKILL_LABELS[s] || s}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  <span className="muted">Not listed</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Vehicle</dt>
              <dd>{VEHICLE_LABELS[hp.vehicle] || 'No vehicle'}</dd>
            </div>
            <div>
              <dt>Rate</dt>
              <dd>
                {hp.hourlyRate ? (
                  `${money(hp.hourlyRate)}/hr`
                ) : (
                  <span className="muted">Not listed</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Available</dt>
              <dd>
                {days || hp.availability?.preferredHours ? (
                  [days, hp.availability?.preferredHours].filter(Boolean).join(' · ')
                ) : (
                  <span className="muted">Not listed</span>
                )}
              </dd>
            </div>
          </dl>
        </Card>
      )}

      <Reviews userId={user.id} />
    </div>
  );
}
