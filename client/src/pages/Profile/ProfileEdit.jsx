import { Link } from 'react-router-dom';
import { updateMe } from '../../api/users';
import { Button, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import ProfileForm from './ProfileForm';
import styles from './ProfilePage.module.css';

export default function ProfileEdit() {
  const { user, setUser } = useAuth();
  const toast = useToast();

  async function save(payload) {
    const me = await updateMe(payload);
    setUser(me);
    toast.success('Profile updated.');
  }

  return (
    <div className={`container page ${styles.page}`}>
      <header className={styles.header}>
        <h1>Edit profile</h1>
        <p className="muted">
          This is what other students see about you.{' '}
          <Link to={`/users/${user.id}`}>View your public profile</Link>
        </p>
      </header>
      <ProfileForm
        user={user}
        onSave={save}
        submitLabel="Save changes"
        secondaryAction={
          <Button variant="ghost" to="/jobs">
            Cancel
          </Button>
        }
      />
    </div>
  );
}