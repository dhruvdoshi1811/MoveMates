import { useEffect, useState } from 'react';
import { getPriceSuggestion } from '../../api/jobs';
import { Button, Input, Skeleton } from '../../components/ui';
import {
  JOB_TYPE_OPTIONS,
  accessSummary,
  formatHours,
  formatWhen,
  money,
  stairsFlights,
  startDate,
} from './postJobForm';
import styles from './PostJob.module.css';

/** Re-fetches whenever hours, helpers, stairs, vehicle or date change (debounced). */
function usePriceSuggestion(form) {
  const start = startDate(form);
  const key = JSON.stringify({
    hours: form.estimatedHours,
    helpers: form.helpersNeeded,
    stairsFloors: stairsFlights(form),
    vehicleNeeded: form.vehicleNeeded ? 1 : 0,
    date: start ? start.toISOString() : undefined,
  });
  const [state, setState] = useState({ status: 'loading', data: null });

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading' }));
    const timer = setTimeout(() => {
      getPriceSuggestion(JSON.parse(key), { signal: controller.signal })
        .then((data) => setState({ status: 'ready', data }))
        .catch((err) => {
          if (err.name !== 'AbortError') setState({ status: 'error', data: null });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  return state;
}

function SuggestionCard({ suggestion, onUse }) {
  const { status, data } = suggestion;
  let body;
  if (data) {
    body = (
      <>
        <p className={styles.suggestionTitle}>
          {`Suggested: $${data.low}–${data.high} per helper`}
        </p>
        <p className={styles.suggestionReason}>
          {data.reason} That’s about {money(data.perHour)}/hr.
        </p>
        <Button size="sm" variant="secondary" onClick={() => onUse(data.perHelper)}>
          Use {money(data.perHelper)}
        </Button>
      </>
    );
  } else if (status === 'error') {
    body = (
      <p className={styles.suggestionReason}>
        We couldn’t load a suggested price right now. Typical on MoveMates: $15–22/hr per helper.
      </p>
    );
  } else {
    body = (
      <>
        <Skeleton width="60%" height={22} />
        <Skeleton width="90%" />
      </>
    );
  }
  return (
    <section
      className={styles.suggestion}
      aria-label="Suggested price"
      aria-busy={status === 'loading'}
      aria-live="polite"
    >
      <span className={styles.suggestionIcon} aria-hidden="true">
        💡
      </span>
      <div className={styles.suggestionBody}>{body}</div>
    </section>
  );
}

function ReviewSection({ title, step, onEdit, children }) {
  return (
    <section className={styles.reviewSection}>
      <div className={styles.reviewHeader}>
        <h4>{title}</h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onEdit(step)}
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          Edit
        </Button>
      </div>
      <dl className={styles.facts}>{children}</dl>
    </section>
  );
}

function Fact({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

export default function StepReview({ form, update, errors, onEdit }) {
  const suggestion = usePriceSuggestion(form);
  const budget = Number(form.budgetPerHelper) > 0 ? Number(form.budgetPerHelper) : 0;
  const helpers = form.helpersNeeded;
  const helpersText = `${helpers} helper${helpers === 1 ? '' : 's'}`;
  const items = form.items.filter((item) => item.name.trim());
  const typeLabel = JOB_TYPE_OPTIONS.find((t) => t.value === form.type)?.label || '—';

  return (
    <div className={styles.step}>
      <SuggestionCard
        suggestion={suggestion}
        onUse={(value) => update({ budgetPerHelper: String(value) })}
      />

      <Input
        label="Budget per helper"
        required
        type="number"
        inputMode="decimal"
        min="1"
        max="5000"
        step="1"
        prefix="$"
        suffix="per helper"
        value={form.budgetPerHelper}
        onChange={(e) => update({ budgetPerHelper: e.target.value })}
        error={errors.budgetPerHelper}
        hint={
          budget
            ? `About ${money(Math.round(budget / form.estimatedHours))}/hr for ${formatHours(form.estimatedHours)} of work.`
            : 'What each helper earns for the whole job.'
        }
      />

      <div className={styles.review}>
        <h3 className={styles.reviewTitle}>Review your job</h3>

        <ReviewSection title="Job basics" step={1} onEdit={onEdit}>
          <Fact label="Title">{form.title}</Fact>
          <Fact label="Type">{typeLabel}</Fact>
          <Fact label="When">{formatWhen(form)}</Fact>
          <Fact label="Crew">
            {helpersText} · {formatHours(form.estimatedHours)}
          </Fact>
        </ReviewSection>

        <ReviewSection title="Place & items" step={2} onEdit={onEdit}>
          <Fact label="From">
            {form.pickup.address} <span className={styles.subtle}>· {accessSummary(form.pickup)}</span>
          </Fact>
          <Fact label="To">
            {form.dropoff.address}{' '}
            <span className={styles.subtle}>· {accessSummary(form.dropoff)}</span>
          </Fact>
          <Fact label="Items">
            {items
              .map((item) => (item.quantity > 1 ? `${item.quantity} × ${item.name.trim()}` : item.name.trim()))
              .join(', ')}
          </Fact>
          <Fact label="Vehicle">{form.vehicleNeeded ? 'Needed' : 'Not needed'}</Fact>
          <Fact label="Photos">
            {form.photos.length ? (
              <span className={styles.thumbs}>
                {form.photos.map((url, i) => (
                  <img key={url} src={url} alt={`Job photo ${i + 1}`} />
                ))}
              </span>
            ) : (
              'None'
            )}
          </Fact>
          {form.notes.trim() && <Fact label="Notes">{form.notes.trim()}</Fact>}
        </ReviewSection>

        <div className={styles.total}>
          <div>
            <span className={styles.totalLabel}>Total for {helpersText}</span>
            <span className={styles.subtle}>
              {helpers} × {budget ? money(budget) : '$—'}
            </span>
          </div>
          <strong className={styles.totalAmount}>{budget ? money(budget * helpers) : '—'}</strong>
        </div>
      </div>

      <p className={styles.legal}>
        MoveMates is a course project; posters and helpers are responsible for items and safety.
      </p>
    </div>
  );
}