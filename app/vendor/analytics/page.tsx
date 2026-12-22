import { Suspense } from 'react'
import { Analytics } from '@/components/vendor/pages'

export const metadata = { title: 'Analytics' }

export default function Page() {
  return (
    <Suspense>
      <Analytics />
    </Suspense>
  )
}
