import { ComingSoonModule } from '@/components/shared/coming-soon-module';

export default function PayoutsPage() {
  return (
    <ComingSoonModule
      title="Payout Approvals"
      description="Review and approve driver withdrawal requests."
      plannedNote="Admin payout list/approval endpoints are not yet exposed by the Daily Ride backend."
    />
  );
}
