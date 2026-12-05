import { EmptyState, Button } from '../../components/ui';

/**
 * Temporary page for routes a teammate hasn't built yet.
 * OWNERS: replace the <Placeholder …/> element for your route in App.jsx with your real page.
 */
export default function Placeholder({ title, owner }) {
  return (
    <div className="container page">
      <EmptyState
        icon="🚧"
        title={title}
        message={`This page is coming soon${owner ? ` (${owner} is building it)` : ''}.`}
        action={
          <Button variant="secondary" to="/jobs">
            Back to jobs
          </Button>
        }
      />
    </div>
  );
}
