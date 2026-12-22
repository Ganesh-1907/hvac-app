import { Suspense } from 'react'
import { CalendarPage } from '@/components/vendor/pages'

export const metadata = { title: 'Calendar' }

export default function Page() {
  return (
    <Suspense>
      <CalendarPage />
    </Suspense>
  )
}
