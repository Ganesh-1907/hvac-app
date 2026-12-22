import { Suspense } from 'react'
import { Vendors } from '@/components/admin/vendors'

export const metadata = { title: 'Vendors' }

export default function Page() {
  return (
    <Suspense>
      <Vendors />
    </Suspense>
  )
}
