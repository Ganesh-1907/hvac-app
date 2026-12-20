import { Suspense } from 'react'
import { BookingWizard } from '@/components/booking-wizard'

export const metadata = { title: 'Book a service' }

export default function Page() {
  return (
    <Suspense>
      <BookingWizard />
    </Suspense>
  )
}
