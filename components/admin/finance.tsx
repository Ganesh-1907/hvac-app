'use client'

import { Download } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { api } from '@/lib/api'
import { useAct, useApi } from '@/lib/hooks'
import type { CommissionRow, FeedbackRow, LogEntry } from '@/lib/types'
import { fmtDate, fmtDateTime, inr, today } from '@/lib/utils'
import { DataTable } from '../data-table'
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Input, KpiCard, PageHeader, Stars } from '../kit'
import { LoadError, Loading } from '../shell'

type Settlement = { id: string; vendorId: string; vendor: string; direction: 'to_vendor' | 'from_vendor'; amount: number; reference: string; paidOn: string; invoiceCount: number }
type Pay = { row: CommissionRow; direction: 'to_vendor' | 'from_vendor'; amount: number }
export function Finance() {
  const q = useApi<CommissionRow[]>('/admin/commission')
  const past = useApi<Settlement[]>('/admin/settlements')
  const { run, busy, fields } = useAct()
  const [pay, setPay] = useState<Pay | null>(null)
  const [ref, setRef] = useState('')
  const [date, setDate] = useState(today)
  if (!q.data) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const sum = (k: 'billed' | 'commission' | 'owedToVendor' | 'owedToUs') => q.data.reduce((n, r) => n + r[k], 0)
  const open = (row: CommissionRow, direction: Pay['direction']) => { setRef(''); setPay({ row, direction, amount: direction === 'to_vendor' ? row.owedToVendor : row.owedToUs }) }
  return (
    <>
      <PageHeader title="Commission and payouts" description="Pay vendors from your bank, then record it here." action={<Button variant="outline" loading={busy === 'csv'} onClick={() => run('csv', () => api.download('/admin/commission?format=csv', 'commission.csv'))}><Download /> Download for Excel</Button>} />
      <div data-tour="finance" className="grid grid-cols-2 gap-3 lg:grid-cols-4"><KpiCard label="We owe vendors" value={sum('owedToVendor')} format={inr} /><KpiCard label="Vendors owe us" value={sum('owedToUs')} format={inr} /><KpiCard label="Commission earned" value={sum('commission')} format={inr} /><KpiCard label="Total billed" value={sum('billed')} format={inr} /></div>
      <Card><DataTable rows={q.data} rowKey={(r) => r.vendorId} search={(r) => r.vendor} pageSize={20} empty="Approved vendors appear here." columns={[
        { key: 'v', header: 'Vendor', cell: (r) => <Link className="text-primary" href={`/admin/vendors?id=${r.vendorId}`}>{r.vendor}</Link> }, { key: 'j', header: 'Jobs', cell: (r) => r.jobs, sort: (r) => r.jobs }, { key: 'b', header: 'Billed', cell: (r) => inr(r.billed), sort: (r) => r.billed }, { key: 'c', header: 'Commission', cell: (r) => inr(r.commission), sort: (r) => r.commission },
        { key: 'o', header: 'We owe', cell: (r) => inr(r.owedToVendor), sort: (r) => r.owedToVendor }, { key: 'u', header: 'Owes us', cell: (r) => inr(r.owedToUs), sort: (r) => r.owedToUs },
        { key: 'x', header: '', cell: (r) => <span className="flex flex-wrap gap-2">{r.owedToVendor > 0 && <Button size="sm" onClick={() => open(r, 'to_vendor')}>Record payout</Button>}{r.owedToUs > 0 && <Button size="sm" variant="outline" onClick={() => open(r, 'from_vendor')}>Record receipt</Button>}</span> },
      ]} /></Card>
      <Card><CardHeader title="Payment history" description="Everything recorded here, newest first." />{past.error ? <LoadError message={past.error.message} /> : <DataTable loading={!past.data} rows={past.data ?? []} rowKey={(r) => r.id} search={(r) => `${r.vendor} ${r.reference}`} empty="Payments you record appear here." columns={[
        { key: 'v', header: 'Vendor', cell: (r) => <Link className="text-primary" href={`/admin/vendors?id=${r.vendorId}`}>{r.vendor}</Link>, sort: (r) => r.vendor }, { key: 'k', header: 'Type', cell: (r) => (r.direction === 'to_vendor' ? 'Paid to vendor' : 'Received from vendor') }, { key: 'a', header: 'Amount', cell: (r) => inr(r.amount), sort: (r) => r.amount },
        { key: 'r', header: 'Bank reference', cell: (r) => <span className="break-all">{r.reference}</span> }, { key: 'd', header: 'Date', cell: (r) => fmtDate(r.paidOn), sort: (r) => r.paidOn }, { key: 'n', header: 'Invoices', cell: (r) => r.invoiceCount },
      ]} />}</Card>
      <Dialog open={!!pay} onClose={() => setPay(null)} title={pay?.direction === 'to_vendor' ? 'Record a payout' : 'Record commission received'} description={pay ? `${pay.row.vendor}: ${inr(pay.amount)}` : ''} size="sm" footer={<><Button variant="outline" onClick={() => setPay(null)}>Close</Button><Button disabled={ref.trim().length < 3} loading={busy === 'pay'} onClick={async () => { if ((await run('pay', () => api.post('/admin/settlements', { vendorId: pay!.row.vendorId, direction: pay!.direction, amount: pay!.amount, reference: ref, paidOn: date }), 'Recorded')).ok) setPay(null) }}>Record</Button></>}>
        <div className="flex flex-col gap-4"><p className="text-sm text-muted-foreground">This does not move money. It marks all pending invoices as settled.</p><Field label="Bank reference (UTR)" htmlFor="utr" error={fields.reference}><Input id="utr" value={ref} onChange={(e) => setRef(e.target.value)} /></Field><Field label="Date" htmlFor="pd" error={fields.paidOn}><Input id="pd" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></Field></div>
      </Dialog>
    </>
  )
}
export function FeedbackPage() {
  const q = useApi<FeedbackRow[]>('/admin/feedback')
  const { run, busy } = useAct()
  if (!q.data) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const set = (f: FeedbackRow, d: { hidden?: boolean; flagged?: boolean }, done: string) => run(f.id, () => api.patch(`/admin/feedback/${f.id}`, d), done)
  return (
    <>
      <PageHeader title="Feedback" description="Hidden feedback does not count towards a vendor's rating." />
      {!q.data.length ? <Card><EmptyState title="No feedback yet" /></Card> : <div className="grid gap-3 lg:grid-cols-2">{q.data.map((f) => <Card key={f.id} className={`flex flex-col gap-2 p-4 ${f.hidden ? 'opacity-60' : ''}`}><div className="flex flex-wrap items-center justify-between gap-2"><Stars value={f.rating} size="sm" /><span className="flex gap-1">{f.flagged && <Badge tone="warning">Flagged</Badge>}{f.hidden && <Badge>Hidden</Badge>}</span></div><span className="text-sm"><span className="font-semibold">{f.vendor}</span>, rated by {f.customer}</span>{f.comment && <p className="text-sm">{f.comment}</p>}<div className="flex flex-wrap gap-1.5">{f.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div><div className="flex flex-wrap items-center justify-between gap-2"><Link className="inline-flex items-center text-xs text-primary" href={`/admin/bookings?id=${f.booking}`}>{f.booking} · {fmtDateTime(f.createdAt)}</Link><span className="flex gap-2"><Button size="sm" variant="outline" disabled={!!busy} onClick={() => set(f, { flagged: !f.flagged }, 'Saved')}>{f.flagged ? 'Remove flag' : 'Flag'}</Button><Button size="sm" variant="outline" disabled={!!busy} onClick={() => set(f, { hidden: !f.hidden }, f.hidden ? 'Feedback is visible' : 'Feedback is hidden')}>{f.hidden ? 'Show' : 'Hide'}</Button></span></div></Card>)}</div>}
    </>
  )
}
type Log = LogEntry & { id: string; booking: string | null; vendor: string | null }
export function ActivityPage() {
  const [page, setPage] = useState(1)
  const q = useApi<Log[]>(`/admin/activity-log?page=${page}`)
  if (!q.data) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  return (
    <>
      <PageHeader title="Activity log" description="Who did what, newest first." />
      <Card><DataTable rows={q.data} pageSize={100} rowKey={(a) => a.id} search={(a) => `${a.actor} ${a.action} ${a.booking} ${a.vendor} ${a.note}`} columns={[
        { key: 'a', header: 'Action', cell: (a) => <span className="first-letter:uppercase">{a.action}</span> }, { key: 'w', header: 'By', cell: (a) => a.actor }, { key: 't', header: 'When', cell: (a) => fmtDateTime(a.at) }, { key: 'b', header: 'Booking or vendor', cell: (a) => (a.booking ? <Link className="text-primary" href={`/admin/bookings?id=${a.booking}`}>{a.booking}</Link> : a.vendor ?? '–') }, { key: 'n', header: 'Details', cell: (a) => <span className="break-words">{a.note}{a.action === 'setting changed' ? `: ${a.from} to ${a.to}` : ''}</span> },
      ]} /><div className="flex items-center justify-between border-t border-border p-3"><Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button><span className="text-sm">Page {page}</span><Button size="sm" variant="outline" disabled={q.data.length < 100} onClick={() => setPage(page + 1)}>Older</Button></div></Card>
    </>
  )
}
