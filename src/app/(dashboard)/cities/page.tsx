import { Suspense } from 'react';
import { CitiesPageClient } from '@/features/cities/cities-page';

export default function CitiesPage() {
  return (
    <Suspense>
      <CitiesPageClient />
    </Suspense>
  );
}
