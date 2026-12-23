import { Suspense } from 'react';
import { SosPageClient } from '@/features/sos/sos-page';

export default function SosPage() {
  return (
    <Suspense>
      <SosPageClient />
    </Suspense>
  );
}
