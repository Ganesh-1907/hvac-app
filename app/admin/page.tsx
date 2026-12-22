import { Suspense } from 'react'
import { Overview } from '@/components/admin/overview'

export const metadata = { title: 'Admin overview' }

export default function Page() {
  return (
    <Suspense>
      <Overview />
    </Suspense>
  )
}
