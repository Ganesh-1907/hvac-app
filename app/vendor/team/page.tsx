import { Suspense } from 'react'
import { Team } from '@/components/vendor/pages'

export const metadata = { title: 'Technicians' }

export default function Page() {
  return (
    <Suspense>
      <Team />
    </Suspense>
  )
}
