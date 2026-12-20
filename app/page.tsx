import { Landing } from '@/components/landing'
import { CUSTOMER_LINKS, TopNavShell } from '@/components/shell'

export default function Page() {
  return (
    <TopNavShell links={CUSTOMER_LINKS} wide>
      <Landing />
    </TopNavShell>
  )
}
