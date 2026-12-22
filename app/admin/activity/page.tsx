import { Suspense } from 'react'
import { ActivityPage } from '@/components/admin/finance'

export const metadata = { title: 'Activity log' }

export default function Page() {
  return (
    <Suspense>
      <ActivityPage />
    </Suspense>
  )
}
