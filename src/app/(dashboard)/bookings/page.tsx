import { Suspense } from 'react';
import { BookingsPageClient } from '@/features/bookings/bookings-page';

export default function BookingsPage() {
  return (
    <Suspense>
      <BookingsPageClient />
    </Suspense>
  );
}
