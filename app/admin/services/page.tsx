import { Suspense } from 'react'
import { Catalog } from '@/components/admin/catalog'

export const metadata = { title: 'Services and prices' }

export default function Page() {
  return (
    <Suspense>
      <Catalog />
    </Suspense>
  )
}
