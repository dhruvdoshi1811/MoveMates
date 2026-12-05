import { Button, EmptyState } from '../../components/ui';

export default function NotFound() {
  return (
    <div className="container page">
      <EmptyState
        icon="🧭"
        title="We couldn't find that page"
        message="The link may be broken or the page may have moved."
        action={<Button to="/">Go home</Button>}
      />
    </div>
  );
}
