import { useState } from 'react';
import { Badge, Button, Card, Modal, StarRating } from '../../components/ui';
import { money, plural } from '../Jobs/jobFormat';
import PersonLink from './PersonLink';
import { VEHICLE_LABELS } from './myJobsFormat';
import styles from './PosterJobDetail.module.css';

function priceNote(offer, budget) {
  if (!offer.isCounterOffer) return null;
  return offer.price > budget ? 'proposed a higher price' : 'proposed a lower price';
}

/**
 * One applicant (or crew member) for the poster.
 * Pending offers get Accept / Decline, each behind a confirm dialog.
 */
export default function ApplicantCard({ offer, job, spotsLeft, onAccept, onDecline }) {
  const [confirm, setConfirm] = useState(null); // 'accept' | 'decline' | null
  const [busy, setBusy] = useState(false);
  const { helper } = offer;
  const note = priceNote(offer, job.budgetPerHelper);
  const pending = offer.status === 'pending';
  const fillsJob = spotsLeft === 1;

  async function run() {
    setBusy(true);
    try {
      await (confirm === 'accept' ? onAccept(offer) : onDecline(offer));
      setConfirm(null);
    } catch {
      // The parent already showed a toast; keep the dialog open so they can retry or cancel.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card as="article" className={`${styles.applicant} ${note ? styles.counter : ''}`}>
      <div className={styles.applicantTop}>
        <PersonLink person={helper}>
          <StarRating
            value={helper.ratingAsHelper.avg}
            count={helper.ratingAsHelper.count}
            size="sm"
          />
          <span>· {plural(helper.jobsCompleted, 'job')} done</span>
          <span>· {VEHICLE_LABELS[helper.vehicle] || 'No vehicle'}</span>
        </PersonLink>
        <div className={styles.price}>
          <strong>{money(offer.price)}</strong>
          {note && <span className={styles.counterNote}>{note}</span>}
        </div>
      </div>

      {(offer.hasVehicle || offer.canDoStairs) && (
        <div className={styles.tags}>
          {offer.hasVehicle && (
            <Badge tone="accent" icon="🚗">
              Bringing a vehicle
            </Badge>
          )}
          {offer.canDoStairs && <Badge icon="🪜">OK with stairs</Badge>}
        </div>
      )}

      {offer.message && <blockquote className={styles.message}>“{offer.message}”</blockquote>}

      {pending && (
        <div className={styles.applicantActions}>
          <Button variant="ghost" size="sm" onClick={() => setConfirm('decline')}>
            Decline
          </Button>
          <Button size="sm" onClick={() => setConfirm('accept')}>
            Accept
          </Button>
        </div>
      )}

      <Modal
        open={confirm !== null}
        onClose={() => !busy && setConfirm(null)}
        size="sm"
        title={
          confirm === 'accept'
            ? `Accept ${helper.name} at ${money(offer.price)}?`
            : `Decline ${helper.name}?`
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)} disabled={busy}>
              Not now
            </Button>
            <Button
              variant={confirm === 'accept' ? 'primary' : 'danger'}
              onClick={run}
              loading={busy}
            >
              {confirm === 'accept' ? 'Accept helper' : 'Decline'}
            </Button>
          </>
        }
      >
        {confirm === 'accept'
          ? fillsJob
            ? 'This fills your last spot. The job will be confirmed and the other applicants will be notified automatically.'
            : `${helper.name} joins your crew. You'll still have ${plural(spotsLeft - 1, 'spot')} to fill.`
          : `${helper.name} will be told you went with other helpers. This can't be undone.`}
      </Modal>
    </Card>
  );
}
