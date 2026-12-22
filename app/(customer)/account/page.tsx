import { Suspense } from 'react'
import { Account } from '@/components/account'
import { RoleGuard } from '@/components/shell'

export const metadata = { title: 'My details' }

export default function Page() {
  return (
    <RoleGuard role="customer">
      <Suspense>
        <Account />
      </Suspense>
    </RoleGuard>
  )
}
