import { Suspense } from 'react';
import { DriversPageClient } from '@/features/drivers/drivers-page';

export default function DriversPage() {
  return (
    <Suspense>
      <DriversPageClient />
    </Suspense>
  );
}
