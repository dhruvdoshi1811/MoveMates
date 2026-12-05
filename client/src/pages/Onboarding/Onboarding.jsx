import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { updateMe } from '../../api/users';
import { Button, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import ProfileForm from '../Profile/ProfileForm';
import styles from '../Profile/ProfilePage.module.css';

export default function Onboarding() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [skipping, setSkipping] = useState(false);

  const firstName = user.name.split(' ')[0];
  const from = location.state?.from;
  const next = from && from !== '/onboarding' ? from : '/jobs';

  async function save(payload, message = 'Profile saved. Welcome to MoveMates!') {
    const me = await updateMe(payload);
    setUser(me);
    toast.success(message);
    navigate(next, { replace: true });
  }

  async function skip() {
    setSkipping(true);
    try {
      await save({}, 'You can finish your profile anytime from the account menu.');
    } catch (err) {
      toast.error(err.message);
      setSkipping(false);
    }
  }

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <h1>Welcome, {firstName}! Set up your profile</h1>
        <p className="muted">
          Tell us how you’ll use MoveMates. It takes a minute, and you can change it anytime.
        </p>
      </header>
      <ProfileForm
        user={user}
        onSave={save}
        submitLabel="Save profile"
        secondaryAction={
          <Button variant="ghost" onClick={skip} loading={skipping}>
            Skip for now
          </Button>
        }
      />
    </div>
  );
}