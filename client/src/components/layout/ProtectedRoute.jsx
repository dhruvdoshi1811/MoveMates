import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui';

// Users who haven't finished onboarding are sent to /onboarding first.
// TODO(Soham): flip to true once /onboarding can save the profile (PUT /api/users/me sets onboarded).
export const ONBOARDING_REDIRECT_ENABLED = false;

/**
 * Wrap logged-in routes:
 *   <Route element={<ProtectedRoute />}> ...routes... </Route>
 * Not logged in → "/" (and comes back to the original page after login).
 */
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner size="lg" label="Loading…" />;

  if (!user) {
    return <Navigate to="/" replace state={{ from: location.pathname + location.search }} />;
  }

  if (ONBOARDING_REDIRECT_ENABLED && !user.onboarded && location.pathname !== '/onboarding') {
    return (
      <Navigate to="/onboarding" replace state={{ from: location.pathname + location.search }} />
    );
  }

  return <Outlet />;
}
