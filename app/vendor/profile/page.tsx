import { Suspense } from 'react'
import { ProfilePage } from '@/components/vendor/pages'

export const metadata = { title: 'Business profile' }

export default function Page() {
  return (
    <Suspense>
      <ProfilePage />
    </Suspense>
  )
}
