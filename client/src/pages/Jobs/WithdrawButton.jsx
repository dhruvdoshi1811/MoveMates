import { useState } from 'react';
import { withdrawOffer } from '../../api/offers';
import { Button, Modal, useToast } from '../../components/ui';

/** "Withdraw application" with a confirm dialog. Calls onWithdrawn(updatedOffer) on success. */
export default function WithdrawButton({
  offerId,
  onWithdrawn,
  size = 'md',
  variant = 'secondary',
  fullWidth = false,
  label = 'Withdraw application',
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      const offer = await withdrawOffer(offerId);
      setOpen(false);
      toast.success('Application withdrawn.');
      onWithdrawn?.(offer);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant={variant} size={size} fullWidth={fullWidth} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title="Withdraw application?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              Keep it
            </Button>
            <Button variant="danger" onClick={confirm} loading={busy}>
              Withdraw
            </Button>
          </>
        }
      >
        The poster will no longer see your application. You can apply again while the job is still
        open.
      </Modal>
    </>
  );
}
