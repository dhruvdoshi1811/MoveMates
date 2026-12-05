import { Input } from '../../components/ui';
import NumberStepper from '../../components/forms/NumberStepper';
import RadioCards from '../../components/forms/RadioCards';
import {
  JOB_TYPE_OPTIONS,
  formatDay,
  formatHours,
  peakWeekLabel,
  todayISO,
} from './postJobForm';
import styles from './PostJob.module.css';

export default function StepBasics({ form, update, errors }) {
  const peak = peakWeekLabel(form.date);
  const helpers = form.helpersNeeded;

  return (
    <div className={styles.step}>
      <Input
        label="Job title"
        required
        maxLength={80}
        placeholder="e.g. Studio move-out: Green St to Urbana"
        value={form.title}
        onChange={(e) => update({ title: e.target.value })}
        error={errors.title}
        hint="A short summary helpers see in the job list."
      />

      <RadioCards
        legend="What kind of help do you need?"
        required
        options={JOB_TYPE_OPTIONS}
        columns={4}
        value={form.type}
        onChange={(type) => update({ type })}
        error={errors.type}
      />

      <div className={styles.twoCol}>
        <Input
          label="Date"
          type="date"
          required
          min={todayISO()}
          value={form.date}
          onChange={(e) => update({ date: e.target.value })}
          error={errors.date}
        />
        <Input
          label="Start time"
          type="time"
          required
          step={900}
          value={form.time}
          onChange={(e) => update({ time: e.target.value })}
          error={errors.time}
        />
      </div>

      {peak && (
        <div className={styles.callout} role="note">
          <span aria-hidden="true">⚡</span>
          <p>
            Heads up: {formatDay(form.date)} is {peak}, so jobs fill fast. Post early and consider
            a slightly higher budget.
          </p>
        </div>
      )}

      <div className={styles.twoCol}>
        <NumberStepper
          label="Estimated hours"
          value={form.estimatedHours}
          min={0.5}
          max={12}
          step={0.5}
          format={formatHours}
          onChange={(estimatedHours) => update({ estimatedHours })}
          hint="Your best guess is fine."
        />
        <NumberStepper
          label="Helpers needed"
          value={helpers}
          min={1}
          max={6}
          format={(n) => `${n} helper${n === 1 ? '' : 's'}`}
          onChange={(helpersNeeded) => update({ helpersNeeded })}
          hint={`The job fills automatically once ${helpers} helper${helpers === 1 ? ' is' : 's are'} accepted.`}
        />
      </div>
    </div>
  );
}