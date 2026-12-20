import { CustomerBookings } from '@/components/customer-bookings'
import { RoleGuard } from '@/components/shell'

export const metadata = { title: 'My bookings' }

export default function Page() {
  return (
    <RoleGuard role="customer">
      <CustomerBookings />
    </RoleGuard>
  )
}
