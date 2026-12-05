import { useState } from 'react';
import { Button, Card, Chip, Input, Select, useToast } from '../../components/ui';
import RadioCards from '../../components/forms/RadioCards';
import styles from './ProfileForm.module.css';

const ROLE_OPTIONS = [
  { value: 'poster', label: 'Get help moving', icon: '📦', hint: 'Post jobs and hire helpers' },
  { value: 'helper', label: 'Help others', icon: '💪', hint: 'Find jobs and earn money' },
  { value: 'both', label: 'Both', icon: '🤝', hint: 'Post jobs and help out' },
];

const SKILL_OPTIONS = [
  { value: 'packing', label: 'Packing', icon: '📦' },
  { value: 'lifting', label: 'Heavy lifting', icon: '🏋️' },
  { value: 'assembly', label: 'Furniture assembly', icon: '🔧' },
  { value: 'driving', label: 'Driving', icon: '🚗' },
];

const VEHICLE_OPTIONS = [
  { value: 'none', label: 'No vehicle' },
  { value: 'sedan', label: 'Sedan' },
  { value: 'suv', label: 'SUV' },
  { value: 'truck', label: 'Pickup truck or van' },
];

const VEHICLE_HINTS = {
  none: 'No problem: plenty of jobs are just packing and carrying.',
  sedan: 'Fits boxes, not furniture.',
  suv: 'Fits boxes and small furniture like chairs and desks.',
  truck: 'Fits furniture, mattresses and appliances.',
};

const DAY_OPTIONS = [
  { value: 'M', label: 'Mon' },
  { value: 'T', label: 'Tue' },
  { value: 'W', label: 'Wed' },
  { value: 'Th', label: 'Thu' },
  { value: 'F', label: 'Fri' },
  { value: 'Sa', label: 'Sat' },
  { value: 'Su', label: 'Sun' },
];

const toggle = (list, value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

function initialState(user) {
  const hp = user.helperProfile || {};
  return {
    role: user.role || 'both',
    skills: hp.skills || [],
    vehicle: hp.vehicle || 'none',
    hourlyRate: hp.hourlyRate ?? '',
    days: hp.availability?.days || [],
    preferredHours: hp.availability?.preferredHours || '',
    bio: hp.bio || '',
  };
}

function validate(form) {
  const errors = {};
  if (form.role !== 'poster' && form.hourlyRate !== '') {
    const rate = Number(form.hourlyRate);
    if (!Number.isFinite(rate) || rate < 1 || rate > 200) {
      errors.hourlyRate = 'Enter a rate between $1 and $200, or leave it blank.';
    }
  }
  if (form.bio.length > 500) errors.bio = 'Keep your bio under 500 characters.';
  return errors;
}

function toPayload(form) {
  const bio = form.bio.trim();
  if (form.role === 'poster') return { role: form.role, helperProfile: { bio } };
  return {
    role: form.role,
    helperProfile: {
      skills: form.skills,
      vehicle: form.vehicle,
      hourlyRate: form.hourlyRate === '' ? null : Number(form.hourlyRate),
      availability: { days: form.days, preferredHours: form.preferredHours.trim() },
      bio,
    },
  };
}

/**
 * Shared by /onboarding and /profile/edit.
 *   <ProfileForm user={user} onSave={async (payload) => …} submitLabel="Save profile"
 *                secondaryAction={<Button variant="ghost">Skip for now</Button>} />
 * onSave gets the PUT /api/users/me body. Throw from it to show an error toast.
 */
export default function ProfileForm({ user, onSave, submitLabel = 'Save profile', secondaryAction }) {
  const toast = useToast();
  const [form, setForm] = useState(() => initialState(user));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const isHelper = form.role !== 'poster';

  async function handleSubmit(e) {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await onSave(toPayload(form));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Card padding="lg" className={styles.section}>
        <RadioCards
          legend="How will you use MoveMates?"
          options={ROLE_OPTIONS}
          value={form.role}
          onChange={(role) => set({ role })}
          columns={3}
        />
      </Card>

      {isHelper && (
        <Card padding="lg" className={styles.section}>
          <div>
            <h2 className={styles.sectionTitle}>Your helper profile</h2>
            <p className={styles.sectionIntro}>Posters see this when you apply to their jobs.</p>
          </div>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Skills</legend>
            <div className="row">
              {SKILL_OPTIONS.map((skill) => (
                <Chip
                  key={skill.value}
                  icon={skill.icon}
                  selected={form.skills.includes(skill.value)}
                  onClick={() => set({ skills: toggle(form.skills, skill.value) })}
                >
                  {skill.label}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div className={styles.twoCol}>
            <Select
              label="Vehicle"
              value={form.vehicle}
              onChange={(e) => set({ vehicle: e.target.value })}
              options={VEHICLE_OPTIONS}
              hint={VEHICLE_HINTS[form.vehicle]}
            />
            <Input
              label="Hourly rate"
              type="number"
              inputMode="decimal"
              min="1"
              max="200"
              step="1"
              prefix="$"
              suffix="/ hr"
              value={form.hourlyRate}
              onChange={(e) => set({ hourlyRate: e.target.value })}
              hint="Typical on MoveMates: $15–22/hr"
              error={errors.hourlyRate}
            />
          </div>

          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Days you’re usually free</legend>
            <div className="row">
              {DAY_OPTIONS.map((day) => (
                <Chip
                  key={day.value}
                  selected={form.days.includes(day.value)}
                  onClick={() => set({ days: toggle(form.days, day.value) })}
                >
                  {day.label}
                </Chip>
              ))}
            </div>
          </fieldset>

          <Input
            label="Preferred hours"
            placeholder="e.g. Weekday mornings, after 3pm on Fridays"
            maxLength={100}
            value={form.preferredHours}
            onChange={(e) => set({ preferredHours: e.target.value })}
          />
        </Card>
      )}

      <Card padding="lg" className={styles.section}>
        <Input
          label="Short bio (optional)"
          multiline
          maxLength={500}
          placeholder="e.g. Junior in CS, lived in 3 dorms, very good at fitting a whole room into a car trunk."
          value={form.bio}
          onChange={(e) => set({ bio: e.target.value })}
          hint={`${form.bio.length}/500`}
          error={errors.bio}
        />
      </Card>

      <div className={styles.actions}>
        {secondaryAction}
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}