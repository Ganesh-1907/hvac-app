import { Suspense } from 'react'
import { Orders } from '@/components/vendor/orders'

export const metadata = { title: 'Orders' }

export default function Page() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  )
}
