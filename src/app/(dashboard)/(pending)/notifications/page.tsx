import { ComingSoonModule } from '@/components/shared/coming-soon-module';

export default function NotificationsPage() {
  return (
    <ComingSoonModule
      title="Broadcast Notifications"
      description="Send targeted push and SMS announcements to drivers and passengers."
      plannedNote="Broadcast campaign endpoints are not yet implemented in the backend API."
    />
  );
}
