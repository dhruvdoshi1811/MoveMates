import { useState } from 'react';
import { updateJob } from '../../api/jobs';
import NumberStepper from '../../components/forms/NumberStepper';
import { Button, Input, Modal, useToast } from '../../components/ui';
import { plural } from '../Jobs/jobFormat';
import styles from './PosterJobDetail.module.css';

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function initialForm(job) {
  const d = new Date(job.date);
  return {
    title: job.title,
    date: localDate(d),
    time: localTime(d),
    estimatedHours: job.estimatedHours,
    helpersNeeded: job.helpersNeeded,
    budgetPerHelper: String(job.budgetPerHelper),
    notes: job.notes || '',
  };
}

function validate(form) {
  const errors = {};
  if (form.title.trim().length < 3) errors.title = 'Give your job a short title.';
  const start = new Date(`${form.date}T${form.time}`);
  if (!form.date || !form.time || Number.isNaN(start.getTime())) {
    errors.date = 'Pick a date and start time.';
  } else if (start <= new Date()) {
    errors.date = 'Pick a date and time in the future.';
  }
  const budget = Number(form.budgetPerHelper);
  if (!(budget > 0)) errors.budgetPerHelper = 'Budget must be more than $0.';
  return errors;
}

/**
 * Edit the basics of an open job (title, time, hours, helpers, budget, notes).
 * Addresses and items stay as posted. Calls onSaved(updatedJob).
 */
export default function EditJobModal({ job, open, onClose, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(() => initialForm(job));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const minHelpers = Math.max(1, job.spotsFilled + 1);

  async function save(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const updated = await updateJob(job.id, {
        title: form.title.trim(),
        date: new Date(`${form.date}T${form.time}`).toISOString(),
        estimatedHours: form.estimatedHours,
        helpersNeeded: form.helpersNeeded,
        budgetPerHelper: Number(form.budgetPerHelper),
        notes: form.notes.trim(),
      });
      toast.success('Job updated.');
      onSaved(updated);
    } catch (err) {
      const fieldErrors = Object.fromEntries(
        (err.details || []).map((d) => [d.path === 'time' ? 'date' : d.path, d.message]),
      );
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      else toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title="Edit job"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="edit-job-form" loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="edit-job-form" className={styles.editForm} onSubmit={save} noValidate>
        <Input
          label="Title"
          value={form.title}
          maxLength={80}
          onChange={(e) => set({ title: e.target.value })}
          error={errors.title}
          required
        />
        <div className={styles.editRow}>
          <Input
            label="Date"
            type="date"
            value={form.date}
            onChange={(e) => set({ date: e.target.value })}
            error={errors.date}
            required
          />
          <Input
            label="Start time"
            type="time"
            value={form.time}
            onChange={(e) => set({ time: e.target.value })}
            required
          />
        </div>
        <div className={styles.editRow}>
          <NumberStepper
            label="Estimated hours"
            value={form.estimatedHours}
            min={0.5}
            max={12}
            step={0.5}
            format={(n) => plural(n, 'hour')}
            onChange={(n) => set({ estimatedHours: n })}
          />
          <NumberStepper
            label="Helpers needed"
            value={form.helpersNeeded}
            min={minHelpers}
            max={6}
            format={(n) => plural(n, 'helper')}
            onChange={(n) => set({ helpersNeeded: n })}
            hint={
              job.spotsFilled
                ? `You've accepted ${plural(job.spotsFilled, 'helper')}, so you need at least ${minHelpers}.`
                : undefined
            }
          />
        </div>
        <Input
          label="Budget per helper"
          type="number"
          inputMode="decimal"
          min="1"
          prefix="$"
          value={form.budgetPerHelper}
          onChange={(e) => set({ budgetPerHelper: e.target.value })}
          error={errors.budgetPerHelper}
          hint="Helpers who already applied keep the price they offered."
          required
        />
        <Input
          label="Notes for helpers"
          multiline
          rows={3}
          maxLength={1000}
          value={form.notes}
          onChange={(e) => set({ notes: e.target.value })}
          error={errors.notes}
        />
        <p className={styles.small}>
          To change addresses or items, cancel this job and post a new one.
        </p>
      </form>
    </Modal>
  );
}
