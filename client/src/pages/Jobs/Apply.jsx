import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { applyToJob } from '../../api/offers';
import { Badge, Button, Card, EmptyState, Input, Skeleton, useToast } from '../../components/ui';
import Checkbox from '../../components/forms/Checkbox';
import RadioCards from '../../components/forms/RadioCards';
import WithdrawButton from './WithdrawButton';
import useJob from './useJob';
import { OFFER_STATUS, formatWindow, money, perHour, plural, stairsFlights } from './jobFormat';
import styles from './Apply.module.css';

const MESSAGE_MAX = 500;

function validate(form) {
  const errors = {};
  if (form.mode === 'propose') {
    const price = Number(form.price);
    if (form.price === '' || Number.isNaN(price))
      errors.price = 'Enter the price you want per helper.';
    else if (!Number.isInteger(price)) errors.price = 'Use whole dollars.';
    else if (price < 1) errors.price = 'Your price must be at least $1.';
    else if (price > 5000) errors.price = 'Keep your price under $5,000.';
  }
  if (form.message.length > MESSAGE_MAX) {
    errors.message = `Keep your message under ${MESSAGE_MAX} characters.`;
  }
  return errors;
}

function Success({ job, offer, onWithdrawn }) {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus(), []);
  const status = OFFER_STATUS[offer.status];
  return (
    <Card padding="lg" className={styles.success}>
      <div className={styles.check} aria-hidden="true">
        ✓
      </div>
      <h1 ref={headingRef} tabIndex={-1} className={styles.successTitle}>
        Application sent!
      </h1>
      <p>
        You {offer.isCounterOffer ? 'proposed' : 'applied at'} <strong>{money(offer.price)}</strong>{' '}
        for <Link to={`/jobs/${job.id}`}>{job.title}</Link>.
      </p>
      <p className={styles.statusLine}>
        Status: <Badge tone={status.tone}>{status.label}</Badge>
      </p>
      <p className="muted">
        You won&apos;t be charged or committed until the poster accepts. We&apos;ll notify you when
        they decide.
      </p>
      <div className={styles.successActions}>
        <Button to="/jobs">Find more jobs</Button>
        <WithdrawButton offerId={offer.id} variant="ghost" onWithdrawn={onWithdrawn} />
      </div>
      <Link to="/applications" className={styles.smallLink}>
        See all my applications
      </Link>
    </Card>
  );
}

export default function Apply() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { state: navState } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { status, job, error, reload } = useJob(id);

  const [form, setForm] = useState({
    mode: searchParams.get('mode') === 'propose' ? 'propose' : 'accept',
    price: '',
    message: '',
    hasVehicle: false,
    canDoStairs: false,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(null);

  const update = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      if ('mode' in patch) delete next.price;
      return next;
    });
  };

  const backToJob = (
    <Link to={`/jobs/${id}`} state={navState} className={styles.back}>
      <span aria-hidden="true">←</span> Back to job
    </Link>
  );

  if (status === 'loading') {
    return (
      <div className={`container page ${styles.page}`}>
        {backToJob}
        <Card padding="lg">
          <Skeleton width="60%" height={28} />
          <Skeleton lines={4} />
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className={`container page ${styles.page}`}>
        <EmptyState
          icon="⚠️"
          title={error.status === 404 ? 'Job not found' : "We couldn't load this job"}
          message={error.message}
          action={
            error.status === 404 ? (
              <Button to="/jobs">Find jobs</Button>
            ) : (
              <Button onClick={reload}>Try again</Button>
            )
          }
        />
      </div>
    );
  }

  if (sent) {
    return (
      <div className={`container page ${styles.page}`}>
        <Success
          job={job}
          offer={sent}
          onWithdrawn={() => navigate(`/jobs/${job.id}`, { replace: true, state: navState })}
        />
      </div>
    );
  }

  const activeOffer = job.myOffer && job.myOffer.status !== 'withdrawn' ? job.myOffer : null;
  let blocked = null;
  if (job.isOwner)
    blocked = { title: 'This is your job', message: "You can't apply to your own job." };
  else if (activeOffer) {
    blocked = {
      title: "You've already applied",
      message: `Your application is ${OFFER_STATUS[activeOffer.status].label.toLowerCase()}.`,
    };
  } else if (job.status !== 'open') {
    blocked = {
      title: 'Applications are closed',
      message: 'This job is no longer taking applications.',
    };
  }
  if (blocked) {
    return (
      <div className={`container page ${styles.page}`}>
        {backToJob}
        <EmptyState
          icon="ℹ️"
          title={blocked.title}
          message={blocked.message}
          action={<Button to={`/jobs/${job.id}`}>View job</Button>}
        />
      </div>
    );
  }

  const flights = stairsFlights(job);
  const proposed = Number(form.price);
  const proposedPerHour = proposed > 0 ? perHour(proposed / job.estimatedHours) : null;

  async function submit(e) {
    e.preventDefault();
    const found = validate(form);
    if (Object.keys(found).length) {
      setErrors(found);
      requestAnimationFrame(() => document.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    setSubmitting(true);
    try {
      const offer = await applyToJob({
        jobId: job.id,
        ...(form.mode === 'propose' ? { price: Number(form.price) } : {}),
        message: form.message.trim(),
        hasVehicle: job.vehicleNeeded ? form.hasVehicle : false,
        canDoStairs: flights > 0 ? form.canDoStairs : false,
      });
      setSent(offer);
    } catch (err) {
      const fieldErrors = Object.fromEntries(
        (err.details || []).filter((d) => d.path).map((d) => [d.path, d.message]),
      );
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      toast.error(err.message);
      if (err.code === 'ALREADY_APPLIED' || err.code === 'JOB_NOT_OPEN') reload();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`container page ${styles.page}`}>
      {backToJob}
      <h1 className={styles.title}>Apply to this job</h1>
      <Card className={styles.summary}>
        <strong>{job.title}</strong>
        <span className="muted">
          {formatWindow(job)} · {money(job.budgetPerHelper)} per helper (about{' '}
          {perHour(job.payPerHour)})
        </span>
      </Card>

      <form onSubmit={submit} noValidate className={styles.form}>
        <Card padding="lg" className="stack">
          <RadioCards
            legend="Your price"
            columns={2}
            value={form.mode}
            onChange={(mode) => update({ mode })}
            options={[
              {
                value: 'accept',
                label: `Accept ${money(job.budgetPerHelper)}`,
                hint: 'The listed price',
              },
              {
                value: 'propose',
                label: 'Propose a price',
                hint: 'The poster can accept or decline',
              },
            ]}
          />
          {form.mode === 'propose' && (
            <Input
              label="Your price per helper"
              type="number"
              inputMode="numeric"
              min={1}
              max={5000}
              step={1}
              prefix="$"
              suffix="per helper"
              required
              value={form.price}
              onChange={(e) => update({ price: e.target.value })}
              error={errors.price}
              hint={
                proposedPerHour
                  ? `That's about ${proposedPerHour} for ${plural(job.estimatedHours, 'hour')}.`
                  : `Listed at ${money(job.budgetPerHelper)} for about ${plural(job.estimatedHours, 'hour')}.`
              }
            />
          )}

          <Input
            label="Message to the poster (optional)"
            multiline
            rows={4}
            maxLength={MESSAGE_MAX}
            placeholder="Hi! I've helped friends move before and can be there 10 minutes early."
            value={form.message}
            onChange={(e) => update({ message: e.target.value })}
            error={errors.message}
            hint={`${form.message.length}/${MESSAGE_MAX} characters`}
          />

          {(job.vehicleNeeded || flights > 0) && (
            <fieldset className={styles.checks}>
              <legend className={styles.legend}>What you can bring</legend>
              {job.vehicleNeeded && (
                <Checkbox
                  label="I have a vehicle for this job"
                  hint="The poster asked for someone with a car or truck."
                  checked={form.hasVehicle}
                  onChange={(hasVehicle) => update({ hasVehicle })}
                />
              )}
              {flights > 0 && (
                <Checkbox
                  label={`I can carry items up/down ${plural(flights, 'flight')} of stairs`}
                  checked={form.canDoStairs}
                  onChange={(canDoStairs) => update({ canDoStairs })}
                />
              )}
            </fieldset>
          )}
        </Card>

        <p className={styles.reassure}>
          You won&apos;t be charged or committed until the poster accepts. The job fills
          automatically once {plural(job.helpersNeeded, 'helper')}{' '}
          {job.helpersNeeded === 1 ? 'is' : 'are'} accepted.
        </p>
        <div className={styles.actions}>
          <Button to={`/jobs/${job.id}`} state={navState} variant="ghost">
            Cancel
          </Button>
          <Button type="submit" loading={submitting} size="lg">
            {form.mode === 'propose' && proposed > 0
              ? `Send proposal (${money(proposed)})`
              : 'Send application'}
          </Button>
        </div>
      </form>
    </div>
  );
}
