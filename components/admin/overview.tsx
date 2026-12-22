'use client'

import { AlertTriangle, CheckCircle2, ClipboardList, IndianRupee, ShieldCheck, Users } from 'lucide-react'
import { useApi } from '@/lib/hooks'
import type { SeriesPoint } from '@/lib/types'
import { inr } from '@/lib/utils'
import { SeriesChart } from '../charts'
import { Card, KpiCard, PageHeader } from '../kit'
import { LoadError, Loading } from '../shell'

type Data = { series: SeriesPoint[]; totals: Omit<SeriesPoint, 'period'>; now: { vendorRequests: number; activeVendors: number; needAttention: number; live: number; failedRefunds: number; failedEmails: number; lateJobs: number } }
export function Overview() {
  const q = useApi<Data>('/admin/analytics/overview', 30_000)
  if (q.error) return <LoadError message={q.error.message} />
  if (!q.data) return <Loading />
  const { now, totals, series } = q.data
  return (
    <>
      <PageHeader title="Overview" description="Now, and the last 30 days." />
      {now.failedRefunds > 0 && <Card role="alert" className="border-destructive/40 p-4 text-sm"><span className="font-semibold text-destructive">{now.failedRefunds} refund(s) failed.</span> Open the booking from your alerts and retry.</Card>}
      {now.lateJobs > 0 && <Card role="alert" className="border-destructive/40 p-4 text-sm"><span className="font-semibold text-destructive">Background work is late.</span> {now.lateJobs} booking(s) should have moved on by now. The server may need a restart.</Card>}
      {now.failedEmails > 0 && <Card role="alert" className="border-destructive/40 p-4 text-sm"><span className="font-semibold text-destructive">{now.failedEmails} email(s) could not be sent in the last 7 days.</span> Check the email account in the server settings.</Card>}
      <div data-tour="kpis" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <KpiCard label="Need attention" value={now.needAttention} icon={AlertTriangle} tone={now.needAttention ? 'danger' : 'success'} href="/admin/bookings?attention=1" />
        <KpiCard label="Vendor requests" value={now.vendorRequests} icon={ShieldCheck} href="/admin/vendor-requests" />
        <KpiCard label="Live bookings" value={now.live} icon={ClipboardList} href="/admin/bookings" />
        <KpiCard label="Active vendors" value={now.activeVendors} icon={Users} href="/admin/vendors" />
        <KpiCard label="Jobs completed" value={totals.completed} icon={CheckCircle2} href="/admin/reports" hint="Last 30 days" />
        <KpiCard label="Commission earned" value={totals.commission} format={inr} icon={IndianRupee} href="/admin/finance" hint="Last 30 days" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2"><SeriesChart title="Bookings confirmed" data={series} field="bookings" /><SeriesChart title="Actual amount" description="Invoiced, including GST" data={series} field="actual" money /></div>
    </>
  )
}
