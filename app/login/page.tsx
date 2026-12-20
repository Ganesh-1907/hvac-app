import { Suspense } from 'react'
import { LoginPicker } from '@/components/login-picker'
import { CUSTOMER_LINKS, TopNavShell } from '@/components/shell'

export const metadata = { title: 'Sign in' }

export default function Page() {
  return (
    <TopNavShell links={CUSTOMER_LINKS}>
      <Suspense>
        <LoginPicker />
      </Suspense>
    </TopNavShell>
  )
}
