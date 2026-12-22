import { Suspense } from 'react'
import { Application } from '@/components/vendor/application'

export const metadata = { title: 'Application' }

export default function Page() {
  return (
    <Suspense>
      <Application />
    </Suspense>
  )
}
