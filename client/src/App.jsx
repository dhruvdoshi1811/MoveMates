import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/layout/ProtectedRoute';
import { Spinner } from './components/ui';
import Landing from './pages/Landing/Landing';
import NotFound from './pages/NotFound/NotFound';
import Placeholder from './pages/Placeholder/Placeholder';
import Privacy from './pages/Privacy/Privacy';
import Onboarding from './pages/Onboarding/Onboarding';
import PostJob from './pages/PostJob/PostJob';
import ProfileEdit from './pages/Profile/ProfileEdit';
import Browse from './pages/Jobs/Browse';
import JobDetail from './pages/Jobs/JobDetail';
import Apply from './pages/Jobs/Apply';
import MyApplications from './pages/MyApplications/MyApplications';
import MyJobs from './pages/MyJobs/MyJobs';
import PosterJobDetail from './pages/MyJobs/PosterJobDetail';
import Review from './pages/MyJobs/Review';
import PublicProfile from './pages/PublicProfile/PublicProfile';
import Notifications from './pages/Notifications/Notifications';

const DevUI = import.meta.env.DEV ? lazy(() => import('./pages/DevUI/DevUI')) : null;

/**
 * All routes live here. OWNERS: replace your <Placeholder /> with your page component
 * (import it at the top). Keep the paths as they are.
 */
export default function App() {
  return (
    <Suspense fallback={<Spinner size="lg" />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/privacy" element={<Privacy />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            {/* Soham */}
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/profile/edit" element={<ProfileEdit />} />
            <Route path="/post" element={<PostJob />} />

            {/* Atharva */}
            <Route path="/jobs" element={<Browse />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/jobs/:id/apply" element={<Apply />} />
            <Route path="/applications" element={<MyApplications />} />

            {/* Anshul */}
            <Route path="/my-jobs" element={<MyJobs />} />
            <Route path="/my-jobs/:id" element={<PosterJobDetail />} />
            <Route path="/my-jobs/:id/review" element={<Review />} />
            <Route path="/users/:id" element={<PublicProfile />} />
            <Route path="/notifications" element={<Notifications />} />

            {/* Krishna (stretch) */}
            <Route
              path="/move-out-week"
              element={<Placeholder title="Move-out week" owner="Krishna" />}
            />

            {DevUI && <Route path="/dev/ui" element={<DevUI />} />}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
