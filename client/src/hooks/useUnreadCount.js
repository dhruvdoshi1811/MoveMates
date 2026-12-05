// Unread notification count for the NavBar bell badge.
// TODO(Anshul): poll GET /api/notifications (every ~30s and on route change) and return unreadCount.
// Keep the signature: returns a number. The NavBar already renders the badge when it is > 0.
export default function useUnreadCount() {
  return 0;
}
