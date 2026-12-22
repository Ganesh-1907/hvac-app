import { Suspense } from 'react'
import { VendorRequests } from '@/components/admin/vendors'

export const metadata = { title: 'Vendor requests' }

export default function Page() {
  return (
    <Suspense>
      <VendorRequests />
    </Suspense>
  )
}
