import { Suspense } from 'react';
import { SupportPageClient } from '@/features/support/support-page';

export default function SupportPage() {
  return (
    <Suspense>
      <SupportPageClient />
    </Suspense>
  );
}
