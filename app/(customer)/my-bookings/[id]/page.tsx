import { CustomerBookingDetail } from '@/components/customer-booking-detail'
import { RoleGuard } from '@/components/shell'

export const metadata = { title: 'Booking details' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <RoleGuard role="customer">
      <CustomerBookingDetail id={id} />
    </RoleGuard>
  )
}
