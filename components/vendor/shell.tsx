'use client'

import { BarChart3, CalendarDays, Inbox, LayoutDashboard, Percent, UserRound, Users } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect } from 'react'
import { useApi } from '@/lib/hooks'
import type { Vendor, VendorOrder } from '@/lib/types'
import { LoadError, Loading, RoleGuard, SidebarShell } from '../shell'

const VendorContext = createContext<Vendor | null>(null)
export const useVendor = () => useContext(VendorContext)!

export const VendorShell = ({ children }: { children: React.ReactNode }) => <RoleGuard role="vendor"><Inner>{children}</Inner></RoleGuard>
function Inner({ children }: { children: React.ReactNode }) {
  const q = useApi<Vendor>('/vendor/profile', 30_000)
  const v = q.data
  const open = !!v && ['approved', 'suspended'].includes(v.status)
  const orders = useApi<VendorOrder[]>(open ? '/vendor/orders?tab=new' : null, 5000)
  const applying = usePathname().startsWith('/vendor/application')
  const router = useRouter()
  useEffect(() => { if (v && open === applying) router.replace(open ? '/vendor' : '/vendor/application') }, [v, open, applying, router])
  if (!v) return <main className="mx-auto max-w-3xl p-6">{q.error ? <LoadError message={q.error.message} /> : <Loading />}</main>
  const items = open ? [
    { href: '/vendor', label: 'Dashboard', icon: LayoutDashboard }, { href: '/vendor/orders', label: 'Orders', icon: Inbox, badge: orders.data?.length }, { href: '/vendor/calendar', label: 'Calendar', icon: CalendarDays }, { href: '/vendor/team', label: 'Technicians', icon: Users },
    { href: '/vendor/commission', label: 'Commission and payouts', icon: Percent }, { href: '/vendor/analytics', label: 'Analytics and feedback', icon: BarChart3 }, { href: '/vendor/profile', label: 'Business profile', icon: UserRound },
  ] : [{ href: '/vendor/application', label: 'Application', icon: UserRound }]
  return (
    <VendorContext.Provider value={v}>
      <SidebarShell items={items} title="Vendor panel" home={open ? '/vendor' : '/vendor/application'} bottomNav={open} banner={v.status === 'suspended' ? <p role="status" className="bg-destructive/12 px-4 py-2 text-center text-sm font-medium text-destructive">Your account is suspended and read-only. Contact the platform team.</p> : undefined}>
        {open === applying ? <Loading /> : children}
      </SidebarShell>
    </VendorContext.Provider>
  )
}
