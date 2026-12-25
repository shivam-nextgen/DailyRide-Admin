import { BikeLoader } from '@/components/shared/bike-loader';

export default function DashboardLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-md">
        <BikeLoader slogan="Cruising to your next stop…" />
      </div>
    </div>
  );
}
