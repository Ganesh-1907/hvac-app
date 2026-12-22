import { Suspense } from 'react'
import { Commission } from '@/components/vendor/pages'

export const metadata = { title: 'Commission' }

export default function Page() {
  return (
    <Suspense>
      <Commission />
    </Suspense>
  )
}
