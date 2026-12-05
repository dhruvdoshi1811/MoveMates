import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/layout/NavBar';
import { Card } from '../../components/ui';
import styles from './Privacy.module.css';

const REPO_ISSUES_URL = 'https://github.com/dhruvdoshi1811/MoveMates/issues';
const LAST_UPDATED = 'December 5, 2026';

/** Public privacy policy (no login needed). Linked from Google sign-in branding. */
export default function Privacy() {
  useEffect(() => {
    document.title = 'Privacy policy · MoveMates';
    return () => {
      document.title = 'MoveMates';
    };
  }, []);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className="container">
          <Logo />
        </div>
      </header>

      <main id="main" className="container">
        <Card as="article" padding="lg" className={styles.article}>
          <h1>Privacy policy</h1>
          <p className="muted">Last updated: {LAST_UPDATED}</p>

          <p>
            MoveMates is a student course project: a marketplace where students hire other students
            to help them move. This page explains what information we collect and how we use it.
          </p>

          <h2>Information we collect</h2>
          <ul>
            <li>
              <strong>From your Google account</strong>, when you sign in: your name, email address
              and profile photo. We do not receive your Google password.
            </li>
            <li>
              <strong>Information you add</strong>: your helper profile (skills, vehicle, hourly
              rate, availability), jobs you post (dates, addresses, item lists and photos),
              applications and price offers, and ratings and reviews.
            </li>
            <li>
              <strong>A session cookie</strong> that keeps you logged in. We do not use advertising
              or tracking cookies.
            </li>
          </ul>

          <h2>How we use it</h2>
          <ul>
            <li>To run the app: show jobs, match posters with helpers, and track jobs.</li>
            <li>
              To build trust: your name, photo, ratings and reviews are visible to other MoveMates
              users. Your email address is not shown to other users.
            </li>
            <li>Job addresses are shown to helpers so they can find and do the job.</li>
          </ul>
          <p>
            We do not sell your information or share it with advertisers. Data is stored with our
            hosting and database providers (Render and MongoDB Atlas) and, for job photos, Amazon
            Web Services.
          </p>

          <h2>Your choices</h2>
          <ul>
            <li>You can edit your profile at any time.</li>
            <li>
              To have your account and data deleted, open a request on our{' '}
              <a href={REPO_ISSUES_URL} target="_blank" rel="noreferrer">
                project page
              </a>
              . Don&apos;t include personal details in the request; we will follow up.
            </li>
            <li>
              You can remove MoveMates&apos; access to your Google account in your Google Account
              settings under &quot;Third-party apps &amp; services&quot;.
            </li>
          </ul>

          <h2>Safety and liability</h2>
          <p>
            MoveMates is a course project, not a moving company. Posters and helpers arrange jobs
            and payments between themselves and are responsible for their own items and safety.
          </p>

          <h2>Changes</h2>
          <p>If this policy changes, we will update the date at the top of this page.</p>

          <p className={styles.back}>
            <Link to="/">← Back to MoveMates</Link>
          </p>
        </Card>
      </main>
    </div>
  );
}
