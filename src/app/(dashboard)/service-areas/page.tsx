import { Suspense } from 'react';
import { ServiceAreasPageClient } from '@/features/service-areas/service-areas-page';

export default function ServiceAreasPage() {
  return (
    <Suspense>
      <ServiceAreasPageClient />
    </Suspense>
  );
}
