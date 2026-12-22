import { Suspense } from 'react'
import { OrderDetail } from '@/components/vendor/orders'

export const metadata = { title: 'Order' }

export default function Page() {
  return (
    <Suspense>
      <OrderDetail />
    </Suspense>
  )
}
