import { Suspense } from 'react';
import { RidesPageClient } from '@/features/rides/rides-page';

export default function RidesPage() {
  return (
    <Suspense>
      <RidesPageClient />
    </Suspense>
  );
}
