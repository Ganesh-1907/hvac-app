'use client'

import { useState } from 'react'
import { useApi } from '@/lib/hooks'
import type { SeriesPoint } from '@/lib/types'
import { addDays, fmtDate, inr, today } from '@/lib/utils'
import { SeriesChart } from './charts'
import { DataTable } from './data-table'
import { Card, CardHeader, Field, Select, Stat } from './kit'
import { LoadError, Loading } from './shell'

type Data = { summary: { rating: number; ratings: number; acceptanceRate: number; jobs: number; offers: number; accepted: number; rejected: number; expired: number }; series: SeriesPoint[] }
/** How one vendor is doing. The vendor sees their own; an admin can open anyone's by passing the id. */
export function Performance({ vendorId }: { vendorId?: string }) {
  const [days, setDays] = useState(30)
  const [period, setPeriod] = useState('day')
  const q = useApi<Data>(`${vendorId ? '/admin/analytics/vendor' : '/vendor/analytics'}?from=${addDays(today(), 1 - days)}&period=${period}${vendorId ? `&vendorId=${vendorId}` : ''}`)
  const s = q.data?.summary
  return (
    <>
      <Card data-tour="analytics">
        <CardHeader title="Performance" />
        <div className="grid grid-cols-2 gap-4 p-5 sm:max-w-md">
          <Field label="Period" htmlFor="pf-days"><Select id="pf-days" value={days} onChange={(e) => { const n = Number(e.target.value); setDays(n); setPeriod(n > 90 ? 'month' : n > 30 ? 'week' : 'day') }}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></Select></Field>
          <Field label="Group by" htmlFor="pf-by"><Select id="pf-by" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></Select></Field>
        </div>
        {s && <div className="grid grid-cols-2 gap-4 border-t border-border p-5 sm:grid-cols-4">
          <Stat label="Rating" value={s.ratings ? `${s.rating.toFixed(1)} from ${s.ratings}` : 'No ratings yet'} /><Stat label="Acceptance rate" value={`${s.acceptanceRate}%`} /><Stat label="Orders offered" value={s.offers} /><Stat label="Accepted / rejected / missed" value={`${s.accepted} / ${s.rejected} / ${s.expired}`} />
        </div>}
      </Card>
      {q.error ? <LoadError message={q.error.message} /> : !q.data ? <Loading /> : <>
        <div className="grid gap-6 lg:grid-cols-2"><SeriesChart title="Jobs completed" data={q.data.series} field="completed" /><SeriesChart title="Amount billed" description="Including GST" data={q.data.series} field="actual" money /></div>
        <Card><DataTable rows={[...q.data.series].reverse()} rowKey={(r) => r.period} pageSize={10} columns={[{ key: 'd', header: 'Date', cell: (r) => fmtDate(r.period), sort: (r) => r.period }, { key: 'j', header: 'Jobs completed', cell: (r) => r.completed, sort: (r) => r.completed }, { key: 'a', header: 'Amount billed', cell: (r) => inr(r.actual), sort: (r) => r.actual }, { key: 'n', header: 'Before GST', cell: (r) => inr(r.revenue), sort: (r) => r.revenue }, { key: 'c', header: 'Commission', cell: (r) => inr(r.commission), sort: (r) => r.commission }]} /></Card>
      </>}
    </>
  )
}
