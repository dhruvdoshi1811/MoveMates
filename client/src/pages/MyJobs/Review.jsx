import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getJobCrew } from '../../api/jobs';
import { createReview } from '../../api/reviews';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  StarRating,
  useToast,
} from '../../components/ui';
import PersonLink from './PersonLink';
import styles from './Review.module.css';

const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'];

/**
 * /my-jobs/:id/review — posters rate each helper, helpers rate the poster.
 * People already reviewed are skipped; the page ends on a thank-you state.
 */
export default function Review() {
  const { id } = useParams();
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading' });
  const [drafts, setDrafts] = useState({}); // revieweeId -> { rating, comment }
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null); // number of reviews sent, or 0 when skipped
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    getJobCrew(id, { signal: controller.signal })
      .then((crew) => setState({ status: 'ready', crew }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ status: 'error', error: err });
      });
    return () => controller.abort();
  }, [id, tick]);

  const backTo = state.crew?.viewerRole === 'helper' ? '/applications?tab=past' : `/my-jobs/${id}`;

  let content;
  if (state.status === 'loading') {
    content = (
      <Card>
        <Skeleton width="50%" height={22} />
        <Skeleton lines={3} />
      </Card>
    );
  } else if (state.status === 'error') {
    const forbidden = state.error.status === 403;
    const missing = state.error.status === 404 || state.error.status === 400;
    content = (
      <EmptyState
        icon={forbidden ? '🔒' : missing ? '🔍' : '⚠️'}
        title={
          forbidden
            ? 'Only people who worked this job can review it'
            : missing
              ? 'Job not found'
              : "We couldn't load this page"
        }
        message={forbidden || missing ? undefined : state.error.message}
        action={
          forbidden || missing ? (
            <Button to="/jobs">Find jobs</Button>
          ) : (
            <Button onClick={() => setTick((n) => n + 1)}>Try again</Button>
          )
        }
      />
    );
  } else {
    const { crew } = state;
    const isPoster = crew.viewerRole === 'poster';
    const people = (isPoster ? crew.helpers : [crew.poster]).filter(Boolean);
    const todo = people.filter((p) => !crew.reviewedByMe.includes(p.id));

    if (done !== null) {
      content = (
        <EmptyState
          icon="🎉"
          title={done ? 'Thanks for your review!' : 'No problem'}
          message={
            done
              ? 'Your ratings help other students choose who to move with.'
              : 'You can come back to leave a review any time.'
          }
          action={
            <Button to={backTo}>{isPoster ? 'Back to job' : 'Back to my applications'}</Button>
          }
        />
      );
    } else if (crew.job.status !== 'completed') {
      content = (
        <EmptyState
          icon="⏳"
          title="Reviews open when the job is complete"
          message="Once the poster marks the job complete, everyone on it can leave a review."
          action={<Button to={isPoster ? `/my-jobs/${id}` : `/jobs/${id}`}>Back to job</Button>}
        />
      );
    } else if (!todo.length) {
      content = (
        <EmptyState
          icon="✅"
          title="You've reviewed everyone on this job"
          message="Thanks for helping build trust on MoveMates."
          action={<Button to={backTo}>Done</Button>}
        />
      );
    } else {
      const setDraft = (pid, patch) => {
        setDrafts((d) => ({ ...d, [pid]: { rating: 0, comment: '', ...d[pid], ...patch } }));
        setErrors((e) => ({ ...e, [pid]: undefined, form: undefined }));
      };

      async function submit(e) {
        e.preventDefault();
        const rated = todo.filter((p) => drafts[p.id]?.rating > 0);
        if (!rated.length) {
          setErrors({ form: 'Pick a star rating for at least one person, or choose Skip.' });
          return;
        }
        setSubmitting(true);
        let sent = 0;
        const failed = {};
        for (const person of rated) {
          try {
            await createReview({
              jobId: id,
              revieweeId: person.id,
              rating: drafts[person.id].rating,
              comment: drafts[person.id].comment.trim() || undefined,
            });
            sent += 1;
          } catch (err) {
            // Already reviewed (e.g. from another tab) counts as done.
            if (err.code === 'ALREADY_REVIEWED') sent += 1;
            else failed[person.id] = err.message;
          }
        }
        setSubmitting(false);
        if (Object.keys(failed).length) {
          setErrors(failed);
          toast.error("Some reviews didn't send. Check the messages below and try again.");
          if (sent) setTick((n) => n + 1);
          return;
        }
        toast.success(sent === 1 ? 'Review sent.' : `${sent} reviews sent.`);
        setDone(sent);
      }

      content = (
        <form onSubmit={submit} noValidate className={styles.form}>
          <ul className={styles.list}>
            {todo.map((person) => {
              const draft = drafts[person.id] || { rating: 0, comment: '' };
              return (
                <li key={person.id}>
                  <Card as="fieldset" className={styles.card}>
                    <legend className="visually-hidden">Review {person.name}</legend>
                    <PersonLink person={person} size="lg">
                      {isPoster ? 'Helper' : 'Poster'}
                    </PersonLink>
                    <div className={styles.stars}>
                      <StarRating
                        value={draft.rating}
                        onChange={(rating) => setDraft(person.id, { rating })}
                        label={`Rate ${person.name}`}
                      />
                      <span className={styles.ratingWord} aria-live="polite">
                        {RATING_WORDS[draft.rating]}
                      </span>
                    </div>
                    <Input
                      label="Comment (optional)"
                      multiline
                      rows={3}
                      maxLength={1000}
                      placeholder={
                        isPoster
                          ? 'On time? Careful with your things? Would you hire them again?'
                          : 'Clear instructions? Paid as agreed? Would you help them again?'
                      }
                      value={draft.comment}
                      onChange={(e) => setDraft(person.id, { comment: e.target.value })}
                      error={errors[person.id]}
                    />
                  </Card>
                </li>
              );
            })}
          </ul>
          {errors.form && (
            <p className={styles.formError} role="alert">
              {errors.form}
            </p>
          )}
          <div className={styles.actions}>
            <Button variant="ghost" onClick={() => setDone(0)} disabled={submitting}>
              Skip
            </Button>
            <Button type="submit" loading={submitting}>
              {todo.length > 1 ? 'Submit reviews' : 'Submit review'}
            </Button>
          </div>
        </form>
      );
    }
  }

  const heading =
    state.crew?.viewerRole === 'helper'
      ? 'Rate your poster'
      : state.crew
        ? 'Rate your crew'
        : 'Leave reviews';

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <h1>{heading}</h1>
        {state.crew && <p className="muted">{state.crew.job.title}</p>}
      </header>
      {content}
    </div>
  );
}
