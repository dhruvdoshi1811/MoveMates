import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  Spinner,
  StarRating,
  StatusTimeline,
  Stepper,
  useToast,
} from '../../components/ui';
import styles from './DevUI.module.css';

/** Dev-only gallery of every shared component (route: /dev/ui). Not shipped in production. */
export default function DevUI() {
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [stars, setStars] = useState(4);
  const [step, setStep] = useState(2);
  const [days, setDays] = useState(['M', 'W']);
  const [status, setStatus] = useState('confirmed');

  const toggleDay = (d) => setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));

  return (
    <div className="container page stack">
      <h1>Design system</h1>
      <p className="muted">
        Every shared component in <code>client/src/components/ui</code>. Use these instead of
        building your own.
      </p>

      <Section title="Button">
        <div className="row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button to="/jobs" variant="secondary">
            Link button
          </Button>
        </div>
      </Section>

      <Section title="Input / Select">
        <div className={styles.grid}>
          <Input label="Job title" placeholder="Studio move-out" required />
          <Input
            label="Hourly rate"
            type="number"
            prefix="$"
            suffix="/ hr"
            hint="Typical on MoveMates: $15–22/hr"
            defaultValue={18}
          />
          <Input
            label="Pick-up address"
            error="We couldn't find that address."
            defaultValue="505 Green"
          />
          <Select
            label="Vehicle"
            defaultValue="sedan"
            options={[
              { value: 'none', label: 'No vehicle' },
              { value: 'sedan', label: 'Sedan (fits boxes, not furniture)' },
              { value: 'suv', label: 'SUV' },
              { value: 'truck', label: 'Pickup truck' },
            ]}
          />
          <Input
            label="Message to poster"
            multiline
            placeholder="I have a sedan and can bring dollies."
          />
        </div>
      </Section>

      <Section title="Chip">
        <div className="row">
          {['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'].map((d) => (
            <Chip key={d} selected={days.includes(d)} onClick={() => toggleDay(d)}>
              {d}
            </Chip>
          ))}
        </div>
        <div className="row">
          <Chip selected onRemove={() => toast.info('Removed')}>
            This week
          </Chip>
          <Chip selected onRemove={() => toast.info('Removed')}>
            Vehicle needed
          </Chip>
        </div>
      </Section>

      <Section title="Badge">
        <div className="row">
          <Badge>3rd floor, no elevator</Badge>
          <Badge tone="primary">Full move</Badge>
          <Badge tone="accent">Vehicle needed</Badge>
          <Badge tone="success">Accepted</Badge>
          <Badge tone="warning">Pending</Badge>
          <Badge tone="danger">Declined</Badge>
        </div>
      </Section>

      <Section title="Card">
        <div className={styles.grid}>
          <Card>Default card</Card>
          <Card interactive>Interactive (hover me)</Card>
        </div>
      </Section>

      <Section title="Avatar & StarRating">
        <div className="row">
          <Avatar name="Dhruv Doshi" size="sm" />
          <Avatar name="Dhruv Doshi" />
          <Avatar name="Maya L." size="lg" />
          <Avatar name="Arjun K." size="xl" />
          <StarRating value={4.9} count={18} />
          <StarRating value={0} count={0} />
        </div>
        <div className="row">
          <StarRating value={stars} onChange={setStars} label="Rate Arjun K." />
          <span className="muted">{stars} / 5</span>
        </div>
      </Section>

      <Section title="Stepper">
        <Stepper
          steps={['Job basics', 'Place & items', 'Budget & review']}
          current={step}
          onStepClick={setStep}
        />
        <div className="row">
          <Button size="sm" variant="secondary" onClick={() => setStep((s) => Math.max(1, s - 1))}>
            Back
          </Button>
          <Button size="sm" onClick={() => setStep((s) => Math.min(3, s + 1))}>
            Next
          </Button>
        </div>
      </Section>

      <Section title="StatusTimeline">
        <StatusTimeline status={status} />
        <div className="row">
          {['open', 'confirmed', 'in_progress', 'completed', 'cancelled'].map((s) => (
            <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Modal & Toast">
        <div className="row">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open modal
          </Button>
          <Button variant="secondary" onClick={() => toast.success('Job posted!')}>
            Success toast
          </Button>
          <Button variant="secondary" onClick={() => toast.error('Could not reach MoveMates.')}>
            Error toast
          </Button>
          <Button variant="secondary" onClick={() => toast.info('Draft saved')}>
            Info toast
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Withdraw application?"
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Keep it
              </Button>
              <Button variant="danger" onClick={() => setModalOpen(false)}>
                Withdraw
              </Button>
            </>
          }
        >
          Priya will no longer see your application for this job.
        </Modal>
      </Section>

      <Section title="Loading & empty states">
        <Card>
          <Skeleton width="50%" height={20} />
          <div style={{ height: 12 }} />
          <Skeleton lines={3} />
        </Card>
        <Spinner label="Loading jobs…" />
        <Card>
          <EmptyState
            icon="📦"
            title="No jobs match your filters"
            message="Try a wider distance or clear some filters."
            action={<Button variant="secondary">Clear filters</Button>}
          />
        </Card>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <Card padding="lg" as="section" className="stack">
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </Card>
  );
}
