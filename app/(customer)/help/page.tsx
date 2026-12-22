import { Suspense } from 'react'
import { HelpMap } from '@/components/help-map'

export const metadata = { title: 'How it works' }

export default function Page() {
  return (
    <Suspense>
      <HelpMap />
    </Suspense>
  )
}
