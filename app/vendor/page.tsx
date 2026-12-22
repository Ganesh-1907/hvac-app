import { Suspense } from 'react'
import { Dashboard } from '@/components/vendor/pages'

export const metadata = { title: 'Vendor dashboard' }

export default function Page() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  )
}
