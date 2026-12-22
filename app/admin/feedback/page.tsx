import { Suspense } from 'react'
import { FeedbackPage } from '@/components/admin/finance'

export const metadata = { title: 'Feedback' }

export default function Page() {
  return (
    <Suspense>
      <FeedbackPage />
    </Suspense>
  )
}
