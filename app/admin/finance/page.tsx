import { Suspense } from 'react'
import { Finance } from '@/components/admin/finance'

export const metadata = { title: 'Commission and payouts' }

export default function Page() {
  return (
    <Suspense>
      <Finance />
    </Suspense>
  )
}
