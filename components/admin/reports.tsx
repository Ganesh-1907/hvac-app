'use client'

import { Download } from 'lucide-react'
import { useState } from 'react'
import { api, qs } from '@/lib/api'
import { useAct, useApi, useCities } from '@/lib/hooks'
import type { SeriesPoint } from '@/lib/types'
import { addDays, fmtDate, inr, today } from '@/lib/utils'
import { SeriesChart } from '../charts'
import { DataTable } from '../data-table'
import { Button, Card, Field, Input, PageHeader, Select, Stars, Tabs } from '../kit'
import { LoadError, Loading } from '../shell'

type Tab = 'turnover' | 'vendor-network' | 'ranking' | 'customers'
type Net = { id: string; city: string; listed: number; active: number; pending: number }
type Rank = { rank: number; id: string; vendor: string; city: string; jobs: number; rating: number; ratings: number; acceptanceRate: number; services: number }
type Cust = { id: string; company: string; bookings: number; value: number; lastBooking: string; sectors: string[] }
export function Reports() {
  const cities = useCities()
  const { run, busy } = useAct()
  const [tab, setTab] = useState<Tab>('turnover')
  const [f, setF] = useState(() => ({ from: addDays(today(), -29), to: today(), period: 'day', cityId: '' }))
  const dated = tab === 'turnover' || tab === 'customers'
  const query = qs({ ...(dated ? { from: f.from, to: f.to } : {}), ...(tab === 'turnover' ? { period: f.period } : {}), cityId: tab === 'vendor-network' ? undefined : f.cityId })
  const q = useApi<unknown[]>(f.from && f.to ? `/admin/analytics/${tab}${query}` : null)
  return (
    <>
      <PageHeader title="Reports" description="Days follow Indian time." action={<Button variant="outline" loading={busy === 'csv'} onClick={() => run('csv', () => api.download(`/admin/analytics/${tab}${query ? `${query}&` : '?'}format=csv`, `${tab}.csv`))}><Download /> Download for Excel</Button>} />
      <div data-tour="reports" className="max-w-full self-start"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'turnover', label: 'Turnover' }, { id: 'vendor-network', label: 'Vendors by city' }, { id: 'ranking', label: 'Vendor ranking' }, { id: 'customers', label: 'Customers' }]} /></div>
      {tab !== 'vendor-network' && <Card className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
        {dated && <><Field label="From" htmlFor="f1"><Input id="f1" type="date" value={f.from} max={f.to} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field><Field label="To" htmlFor="f2"><Input id="f2" type="date" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field></>}
        {tab === 'turnover' && <Field label="Group by" htmlFor="f3"><Select id="f3" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></Select></Field>}
        <Field label="City" htmlFor="f4"><Select id="f4" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value })}><option value="">All cities</option>{cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
      </Card>}
      {q.error ? <LoadError message={q.error.message} /> : !q.data ? <Loading /> : tab === 'turnover' ? <Turnover rows={q.data as SeriesPoint[]} />
        : tab === 'vendor-network' ? <Card><DataTable key={tab} rows={q.data as Net[]} rowKey={(r) => r.id} pageSize={25} columns={[{ key: 'c', header: 'City', cell: (r) => r.city, sort: (r) => r.city }, { key: 'l', header: 'Listed', cell: (r) => r.listed, sort: (r) => r.listed }, { key: 'a', header: 'Active', cell: (r) => r.active, sort: (r) => r.active }, { key: 'p', header: 'Waiting for approval', cell: (r) => r.pending, sort: (r) => r.pending }]} /></Card>
        : tab === 'ranking' ? <Card><DataTable key={tab} rows={q.data as Rank[]} rowKey={(r) => r.id} pageSize={25} search={(r) => r.vendor} columns={[{ key: 'v', header: 'Vendor', cell: (r) => r.vendor }, { key: 'c', header: 'City', cell: (r) => r.city, sort: (r) => r.city }, { key: 'k', header: 'Rank in city', cell: (r) => r.rank, sort: (r) => r.rank }, { key: 'j', header: 'Jobs completed', cell: (r) => r.jobs, sort: (r) => r.jobs }, { key: 's', header: 'Services', cell: (r) => r.services, sort: (r) => r.services }, { key: 'r', header: 'Rating', cell: (r) => (r.ratings ? <span className="inline-flex items-center gap-1"><Stars value={r.rating} size="sm" />{r.rating.toFixed(1)}</span> : 'New'), sort: (r) => r.rating }, { key: 'a', header: 'Acceptance', cell: (r) => `${r.acceptanceRate}%`, sort: (r) => r.acceptanceRate }]} /></Card>
        : <Card><Totals rows={q.data as Cust[]} /><DataTable key={tab} rows={q.data as Cust[]} rowKey={(r) => r.id} pageSize={25} search={(r) => r.company} columns={[{ key: 'c', header: 'Company', cell: (r) => r.company }, { key: 'b', header: 'Bookings', cell: (r) => r.bookings, sort: (r) => r.bookings }, { key: 'v', header: 'Value', cell: (r) => inr(r.value), sort: (r) => r.value }, { key: 's', header: 'Sectors', cell: (r) => r.sectors.join(', ') }, { key: 'l', header: 'Last booking', cell: (r) => fmtDate(r.lastBooking), sort: (r) => r.lastBooking }]} /></Card>}
    </>
  )
}
function Totals({ rows }: { rows: Cust[] }) {
  const bookings = rows.reduce((n, r) => n + r.bookings, 0)
  return <p className="border-b border-border px-5 py-4 text-sm font-medium">{rows.length} {rows.length === 1 ? 'company' : 'companies'} ordered, {bookings} booking{bookings === 1 ? '' : 's'} in all{rows.length ? `, ${(bookings / rows.length).toFixed(1)} per company` : ''}</p>
}
function Turnover({ rows }: { rows: SeriesPoint[] }) {
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2"><SeriesChart title="Bookings confirmed" data={rows} field="bookings" /><SeriesChart title="Jobs completed" data={rows} field="completed" /><SeriesChart title="Actual amount" description="Invoiced, including GST" data={rows} field="actual" money /><SeriesChart title="Commission" data={rows} field="commission" money /></div>
      <Card><DataTable rows={[...rows].reverse()} rowKey={(r) => r.period} pageSize={15} columns={[{ key: 'd', header: 'Date', cell: (r) => fmtDate(r.period), sort: (r) => r.period }, { key: 'b', header: 'Bookings', cell: (r) => r.bookings, sort: (r) => r.bookings }, { key: 'v', header: 'Booked value', cell: (r) => inr(r.bookedValue), sort: (r) => r.bookedValue }, { key: 'c', header: 'Jobs completed', cell: (r) => r.completed, sort: (r) => r.completed }, { key: 'a', header: 'Actual amount', cell: (r) => inr(r.actual), sort: (r) => r.actual }, { key: 'n', header: 'Before GST', cell: (r) => inr(r.revenue) }, { key: 'm', header: 'Commission', cell: (r) => inr(r.commission), sort: (r) => r.commission }]} /></Card>
    </>
  )
}
