import { ComingSoonModule } from '@/components/shared/coming-soon-module';

export default function ExportsPage() {
  return (
    <ComingSoonModule
      title="CSV Exports"
      description="Download audited operational reports for finance and compliance."
      plannedNote="Server-side CSV export endpoints are not yet available in the backend API."
    />
  );
}
