import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import { Logo } from '../../components/layout/NavBar';
import { ONBOARDING_REDIRECT_ENABLED } from '../../components/layout/ProtectedRoute';
import { Badge, Button, Card, Spinner, StarRating, useToast } from '../../components/ui';
import styles from './Landing.module.css';

const DEV_ACCOUNTS = [
  { email: 'priya.poster@dev.local', name: 'Priya S. (dev poster)' },
  { email: 'arjun.helper@dev.local', name: 'Arjun K. (dev helper)' },
];

function useStats() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    api
      .get('/stats')
      .then(setStats)
      .catch(() => setStats({}));
  }, []);
  return stats;
}

function Stat({ value, label, loading }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statValue}>{loading ? '…' : (value ?? '—')}</span>
      <span className={styles.statLabel}>{label}</span>
    </div>
  );
}

export default function Landing() {
  const { user, loading, loginWithGoogle, devLogin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const stats = useStats();
  const [signingIn, setSigningIn] = useState(false);

  const afterLogin = useCallback(
    (me) => {
      const from = location.state?.from;
      if (ONBOARDING_REDIRECT_ENABLED && !me.onboarded) navigate('/onboarding', { replace: true });
      else navigate(from && from !== '/' ? from : '/jobs', { replace: true });
      toast.success(`Welcome${me.onboarded ? ' back' : ''}, ${me.name.split(' ')[0]}!`);
    },
    [location.state, navigate, toast],
  );

  const handleCredential = useCallback(
    async (credential) => {
      setSigningIn(true);
      try {
        afterLogin(await loginWithGoogle(credential));
      } catch (err) {
        toast.error(err.message);
      } finally {
        setSigningIn(false);
      }
    },
    [afterLogin, loginWithGoogle, toast],
  );

  const handleGoogleError = useCallback((message) => toast.error(message), [toast]);

  async function handleDevLogin(account) {
    try {
      afterLogin(await devLogin(account.email, account.name));
    } catch (err) {
      toast.error(
        err.status === 404 ? 'Dev login is off. Set ENABLE_DEV_LOGIN=true in .env.' : err.message,
      );
    }
  }

  if (loading) return <Spinner size="lg" />;
  if (user) return <Navigate to={location.state?.from || '/jobs'} replace />;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className="container">
          <Logo />
        </div>
      </header>

      <main id="main">
        <section className={`container ${styles.hero}`}>
          <div className={styles.heroCopy}>
            <Badge tone="accent">Built by students, for students</Badge>
            <h1 className={styles.title}>Moving help from fellow students</h1>
            <p className={styles.lead}>
              Hire students to pack, load and haul for a fair price, or earn money helping others
              move between classes.
            </p>
            <div className={styles.cta}>
              <GoogleSignInButton
                onCredential={handleCredential}
                onError={handleGoogleError}
                busy={signingIn}
              />
              <p className={styles.ctaNote}>
                One click with your Google account. No new password to remember.
              </p>
            </div>

            {import.meta.env.DEV && (
              <div className={styles.devBox}>
                <p className={styles.devTitle}>Local dev only: skip Google</p>
                <div className="row">
                  {DEV_ACCOUNTS.map((a) => (
                    <Button
                      key={a.email}
                      size="sm"
                      variant="secondary"
                      onClick={() => handleDevLogin(a)}
                    >
                      {a.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className={styles.preview} aria-hidden="true">
            <Card padding="lg" className={styles.previewCard}>
              <div className={styles.previewTop}>
                <strong>Studio move-out: Green St → Urbana</strong>
                <span className={styles.price}>$60</span>
              </div>
              <p className={styles.previewMeta}>Sat · 10am–1pm · 2 helpers · 1.2 mi away</p>
              <div className="row">
                <Badge tone="primary">Full move</Badge>
                <Badge tone="accent">Vehicle needed</Badge>
                <Badge>3rd floor, no elevator</Badge>
              </div>
              <div className={styles.previewPoster}>
                Posted by Priya S. <StarRating value={4.9} count={12} size="sm" />
              </div>
            </Card>
            <Card padding="md" className={`${styles.previewCard} ${styles.previewSmall}`}>
              <span className={styles.check}>✓</span> Arjun K. accepted · bringing SUV
            </Card>
          </div>
        </section>

        <section className={styles.statsBand} aria-label="This week on MoveMates">
          <div className={`container ${styles.stats}`}>
            <Stat value={stats?.openJobs} label="open moving jobs" loading={!stats} />
            <Stat
              value={stats?.typicalHourlyRate ? `$${stats.typicalHourlyRate}/hr` : null}
              label="typical helper rate"
              loading={!stats}
            />
            <Stat
              value={stats?.averageHelperRating ? `${stats.averageHelperRating} ★` : null}
              label="average helper rating"
              loading={!stats}
            />
          </div>
        </section>

        <section className={`container ${styles.how}`}>
          <h2 className={styles.sectionTitle}>How it works</h2>
          <div className={styles.columns}>
            <Card padding="lg">
              <h3>Need help moving?</h3>
              <ol className={styles.steps}>
                <li>Post your job in 3 quick steps: when, where, what needs moving.</li>
                <li>Get a suggested fair price, then review applicants and their ratings.</li>
                <li>Accept your crew, track the move, and rate your helpers.</li>
              </ol>
            </Card>
            <Card padding="lg">
              <h3>Want to earn?</h3>
              <ol className={styles.steps}>
                <li>Set your skills, vehicle, rate and free hours once.</li>
                <li>Filter jobs by day, distance, pay and whether a vehicle is needed.</li>
                <li>Apply or propose a price, help out, and build your rating.</li>
              </ol>
            </Card>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className="container">
          <p>
            MoveMates is a CS 409 course project by Team CloseAI. Posters and helpers are
            responsible for their own items and safety.
          </p>
          <p className={styles.footerLinks}>
            <Link to="/privacy">Privacy policy</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
