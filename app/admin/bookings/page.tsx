import { Suspense } from 'react'
import { Bookings } from '@/components/admin/bookings'

export const metadata = { title: 'Bookings' }

export default function Page() {
  return (
    <Suspense>
      <Bookings />
    </Suspense>
  )
}
