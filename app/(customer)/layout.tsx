import { CUSTOMER_LINKS, TopNavShell } from '@/components/shell'

export default function Layout({ children }: { children: React.ReactNode }) {
  return <TopNavShell links={CUSTOMER_LINKS}>{children}</TopNavShell>
}
