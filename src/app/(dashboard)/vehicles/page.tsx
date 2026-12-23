import { Suspense } from 'react';
import { VehiclesPageClient } from '@/features/vehicles/vehicles-page';

export default function VehiclesPage() {
  return (
    <Suspense>
      <VehiclesPageClient />
    </Suspense>
  );
}
