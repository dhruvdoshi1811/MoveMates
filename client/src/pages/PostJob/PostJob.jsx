import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createJob } from '../../api/jobs';
import { Button, Card, Stepper, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import StepBasics from './StepBasics';
import StepPlace from './StepPlace';
import StepReview from './StepReview';
import {
  STEPS,
  clearDraft,
  draftKeyFor,
  emptyForm,
  errorKeyFor,
  firstInvalidStep,
  isDirty,
  loadDraft,
  saveDraft,
  stepForField,
  toPayload,
  validateStep,
} from './postJobForm';
import styles from './PostJob.module.css';

// TODO(Anshul): switch to `/my-jobs/${id}` once the poster job page exists.
const jobPagePath = (id) => `/jobs/${id}`;

const hasErrors = (errors) => Object.keys(errors).length > 0;
// `time` errors are shown with `date`, so editing either clears both.
const errorGroup = (key) => (key === 'time' ? 'date' : key.split('.')[0]);

export default function PostJob() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const draftKey = draftKeyFor(user.id);

  const [initialDraft] = useState(() => loadDraft(draftKey));
  const [form, setForm] = useState(() => initialDraft || emptyForm());
  const [restored, setRestored] = useState(() => isDirty(initialDraft));
  const [errors, setErrors] = useState({});
  const [focusTick, setFocusTick] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const headingRef = useRef(null);

  const requested = Number(searchParams.get('step'));
  const step = [1, 2, 3].includes(requested) ? requested : 1;

  const goTo = useCallback(
    (n, opts) => setSearchParams({ step: String(n) }, { replace: Boolean(opts?.replace) }),
    [setSearchParams],
  );

  // Keep a draft so a refresh doesn't lose anything.
  useEffect(() => {
    saveDraft(draftKey, form);
  }, [draftKey, form]);

  // A typed URL or an old link can't skip unfinished steps.
  useEffect(() => {
    const blocked = firstInvalidStep(form, step - 1);
    if (blocked) goTo(blocked, { replace: true });
  }, [form, step, goTo]);

  // On a new step or after failed validation: focus the first invalid field, else the heading.
  useEffect(() => {
    const invalid = document.querySelector('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
    } else {
      window.scrollTo({ top: 0 });
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [step, focusTick]);

  const update = useCallback((patch) => {
    setForm((f) => ({ ...f, ...patch }));
    const groups = Object.keys(patch).map(errorGroup);
    setErrors((e) => {
      const kept = Object.entries(e).filter(([key]) => !groups.includes(errorGroup(key)));
      return kept.length === Object.keys(e).length ? e : Object.fromEntries(kept);
    });
  }, []);

  function showErrors(found) {
    setErrors(found);
    setFocusTick((n) => n + 1);
  }

  function next() {
    const found = validateStep(step, form);
    if (hasErrors(found)) {
      showErrors(found);
      return;
    }
    setErrors({});
    goTo(step + 1);
  }

  async function submit() {
    const blocked = firstInvalidStep(form, 3);
    if (blocked) {
      showErrors(validateStep(blocked, form));
      if (blocked !== step) goTo(blocked);
      return;
    }
    setSubmitting(true);
    try {
      const job = await createJob(toPayload(form));
      clearDraft(draftKey);
      toast.success('Your job is posted! Helpers can apply now.');
      navigate(jobPagePath(job.id), { replace: true });
    } catch (err) {
      setSubmitting(false);
      const fieldErrors = Object.fromEntries(
        (err.details || []).filter((d) => d.path).map((d) => [errorKeyFor(d.path), d.message]),
      );
      if (hasErrors(fieldErrors)) {
        showErrors(fieldErrors);
        const target = Math.min(...Object.keys(fieldErrors).map(stepForField));
        if (target !== step) goTo(target);
      }
      toast.error(err.message);
    }
  }

  function startOver() {
    clearDraft(draftKey);
    setForm(emptyForm());
    setErrors({});
    setRestored(false);
    goTo(1, { replace: true });
  }

  return (
    <div className={`container page ${styles.page}`}>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        Post a moving job
      </h1>
      <Stepper steps={STEPS} current={step} onStepClick={goTo} />

      {restored && (
        <div className={styles.notice} role="status">
          <span>We restored your unfinished job post.</span>
          <Button variant="ghost" size="sm" onClick={startOver}>
            Start over
          </Button>
        </div>
      )}

      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 3) next();
          else submit();
        }}
      >
        <Card padding="lg">
          <h2 className={styles.stepTitle}>{STEPS[step - 1]}</h2>
          {step === 1 && <StepBasics form={form} update={update} errors={errors} />}
          {step === 2 && (
            <StepPlace
              form={form}
              update={update}
              errors={errors}
              onUploadingChange={setUploading}
            />
          )}
          {step === 3 && <StepReview form={form} update={update} errors={errors} onEdit={goTo} />}
        </Card>

        <div className={styles.actions}>
          {step > 1 && (
            <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={submitting}>
              Back
            </Button>
          )}
          {step < 3 ? (
            <Button type="submit" disabled={uploading}>
              {uploading ? 'Uploading photos…' : 'Next'}
            </Button>
          ) : (
            <Button type="submit" loading={submitting}>
              Post job
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}