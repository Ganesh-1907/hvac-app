'use client'

import { Activity, BarChart3, ClipboardList, IndianRupee, LayoutDashboard, MessageSquare, Settings, ShieldCheck, Tag, Users } from 'lucide-react'
import { useApi } from '@/lib/hooks'
import type { VendorRow } from '@/lib/types'
import { RoleGuard, SidebarShell } from '../shell'

export const AdminShell = ({ children }: { children: React.ReactNode }) => <RoleGuard role="admin"><Inner>{children}</Inner></RoleGuard>
function Inner({ children }: { children: React.ReactNode }) {
  const waiting = useApi<VendorRow[]>('/admin/vendors?status=pending', 30_000)
  return (
    <SidebarShell title="Super admin" home="/admin" bottomNav items={[
      { href: '/admin', label: 'Overview', icon: LayoutDashboard }, { href: '/admin/bookings', label: 'Bookings', icon: ClipboardList }, { href: '/admin/vendor-requests', label: 'Requests', icon: ShieldCheck, badge: waiting.data?.filter((v) => !v.infoRequest).length }, { href: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { href: '/admin/vendors', label: 'Vendors', icon: Users }, { href: '/admin/finance', label: 'Commission and payouts', icon: IndianRupee }, { href: '/admin/services', label: 'Services and cities', icon: Tag }, { href: '/admin/feedback', label: 'Feedback', icon: MessageSquare }, { href: '/admin/activity', label: 'Activity log', icon: Activity }, { href: '/admin/settings', label: 'Settings', icon: Settings },
    ]}>{children}</SidebarShell>
  )
}
