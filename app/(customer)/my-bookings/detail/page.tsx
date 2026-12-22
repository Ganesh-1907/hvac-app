import { Suspense } from 'react'
import { CustomerBookingDetail } from '@/components/customer-booking-detail'
import { RoleGuard } from '@/components/shell'

export const metadata = { title: 'Booking' }

export default function Page() {
  return (
    <RoleGuard role="customer">
      <Suspense>
        <CustomerBookingDetail />
      </Suspense>
    </RoleGuard>
  )
}
