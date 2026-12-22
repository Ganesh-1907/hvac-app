'use client'

import { ChevronLeft, ChevronRight, Inbox, IndianRupee, Plus, Star, Users } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { api } from '@/lib/api'
import { SLOTS } from '@/lib/config'
import { useAct, useApi } from '@/lib/hooks'
import type { BookingStatus, CommissionRow, Employee, FeedbackRow, SeriesPoint, VendorOrder } from '@/lib/types'
import { addDays, cn, fmtDate, fmtDateTime, inr, today } from '@/lib/utils'
import { BusinessFields, businessOf } from '../business-form'
import { SeriesChart } from '../charts'
import { DataTable } from '../data-table'
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, Field, Input, KpiCard, PageHeader, Select, Stars, Stat, Switch } from '../kit'
import { LoadError, Loading } from '../shell'
import { StatusBadge } from '../status'
import { OrderCard } from './orders'
import { useVendor } from './shell'

type Job = { number: string; title: string; date: string; slot: number; status: BookingStatus; locality: string; technician: string | null }

export function Dashboard() {
  const v = useVendor()
  const { run, busy } = useAct()
  const fresh = useApi<VendorOrder[]>('/vendor/orders?tab=new', 5000)
  const jobs = useApi<Job[]>(`/vendor/calendar?from=${today()}&to=${today()}`, 15_000)
  const team = v.employees.filter((e) => e.active).length
  return (
    <>
      <PageHeader title={v.name} description={`${v.locality}, ${v.city}`} action={
        <div data-tour="vendor-availability" className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-2.5">
          <span className="flex flex-col"><span className="text-sm font-semibold">{v.active ? 'Taking orders' : 'Not taking orders'}</span><span className="text-xs text-muted-foreground">{v.active ? 'New orders can reach you' : 'You will not get new orders'}</span></span>
          <Switch label="Take new orders" checked={v.active} disabled={!!busy || v.status !== 'approved'} onChange={(active) => run('active', () => api.patch('/vendor/profile', { active }), active ? 'You are online' : 'You are offline')} />
        </div>} />
      {!team && <Card className="flex flex-wrap items-center justify-between gap-3 border-warning/50 p-4"><p className="text-sm"><span className="font-semibold">Add a technician.</span> You cannot receive orders without one.</p><Link href="/vendor/team" className="text-sm font-semibold text-primary">Add now</Link></Card>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="New orders" value={fresh.data?.length ?? 0} icon={Inbox} href="/vendor/orders" />
        <KpiCard label="Jobs completed" value={v.jobsCompleted} icon={IndianRupee} href="/vendor/commission" />
        <KpiCard label="Rating" value={v.rating} format={(n) => (v.ratingCount ? n.toFixed(1) : 'New')} hint={`${v.ratingCount} ratings`} icon={Star} href="/vendor/analytics" />
        <KpiCard label="Active technicians" value={team} icon={Users} href="/vendor/team" />
      </div>
      {!!fresh.data?.length && <section className="flex flex-col gap-3"><h2 className="text-lg font-semibold">Needs your answer</h2>{fresh.data.map((o) => <OrderCard key={o.number} o={o} />)}</section>}
      <Card><CardHeader title="Today's jobs" /><JobList jobs={jobs.data ?? []} empty="No jobs today." /></Card>
    </>
  )
}
function JobList({ jobs, empty }: { jobs: Job[]; empty: string }) {
  if (!jobs.length) return <p className="p-5 text-sm text-muted-foreground">{empty}</p>
  return <ul>{[...jobs].sort((a, b) => a.slot - b.slot).map((j) => <li key={j.number} className="border-b border-border last:border-0"><Link href={`/vendor/orders/detail?id=${j.number}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-muted/50"><span className="flex min-w-0 flex-col"><span className="text-sm font-medium">{SLOTS[j.slot].label} · {j.title}</span><span className="text-xs text-muted-foreground">{j.number} · {j.locality} · {j.technician ?? 'No technician yet'}</span></span><StatusBadge status={j.status} /></Link></li>)}</ul>
}

export function CalendarPage() {
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [day, setDay] = useState(today)
  const first = `${month}-01`
  const start = addDays(first, -((new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const q = useApi<Job[]>(`/vendor/calendar?from=${days[0]}&to=${days[41]}`, 30_000)
  const go = (n: number) => { const m = addDays(first, n > 0 ? 32 : -1).slice(0, 7); setMonth(m); setDay(m === today().slice(0, 7) ? today() : `${m}-01`) }
  if (q.error) return <LoadError message={q.error.message} />
  return (
    <>
      <PageHeader title="Calendar" description="Accepted jobs. Tap a day to see its jobs." />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card data-tour="calendar" className="p-3 sm:p-5">
          <div className="mb-3 flex items-center justify-between"><Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => go(-1)}><ChevronLeft /></Button><span className="font-semibold">{new Date(`${first}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', month: 'long', year: 'numeric' })}</span><Button size="icon" variant="ghost" aria-label="Next month" onClick={() => go(1)}><ChevronRight /></Button></div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="py-1 text-xs font-medium text-muted-foreground">{d}</span>)}
            {days.map((d) => {
              const n = q.data?.filter((j) => j.date === d).length ?? 0
              return <button key={d} type="button" onClick={() => setDay(d)} aria-pressed={d === day} aria-label={`${fmtDate(d)}, ${n} jobs`} className={cn('flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-sm sm:h-16', d === day ? 'bg-primary text-primary-foreground' : d === today() ? 'bg-primary/10' : 'hover:bg-muted', !d.startsWith(month) && 'opacity-40')}>{Number(d.slice(8))}<span className={cn('h-4 text-[11px] font-semibold', d !== day && 'text-primary')}>{n || ''}</span></button>
            })}
          </div>
        </Card>
        <Card><CardHeader title={fmtDate(day)} /><JobList jobs={q.data?.filter((j) => j.date === day) ?? []} empty="No jobs on this day." /></Card>
      </div>
    </>
  )
}

export function Team() {
  const v = useVendor()
  const { run, busy, fields } = useAct()
  const [edit, setEdit] = useState<Partial<Employee> | null>(null)
  const [off, setOff] = useState<Employee | null>(null)
  const locked = v.status !== 'approved'
  const active = (e: Employee, on: boolean) => run('active', () => api.post<{ reopenedJobs: number }>(`/vendor/employees/${e.id}/active`, { active: on }), on ? `${e.name} is active` : `${e.name} is inactive`)
  const save = async () => {
    const d = { name: edit!.name ?? '', phone: edit!.phone ?? '', skill: edit!.skill ?? '' }
    if ((await run('save', () => (edit!.id ? api.patch(`/vendor/employees/${edit!.id}`, d) : api.post('/vendor/employees', d)), 'Technician saved')).ok) setEdit(null)
  }
  return (
    <>
      <PageHeader title="Technicians" description="Each technician can take one job per slot." action={<Button data-tour="add-technician" disabled={locked} onClick={() => setEdit({})}><Plus /> Add technician</Button>} />
      <Card><DataTable rows={v.employees} rowKey={(e) => e.id} empty="Add your first technician to receive orders." columns={[
        { key: 'name', header: 'Name', cell: (e) => e.name }, { key: 'phone', header: 'Mobile', cell: (e) => <a className="text-primary" href={`tel:+91${e.phone}`}>{e.phone}</a> }, { key: 'skill', header: 'Skill', cell: (e) => e.skill || '–' },
        { key: 'active', header: 'Active', cell: (e) => <Switch label={`${e.name} active`} checked={e.active} disabled={locked || !!busy} onChange={(on) => (on ? active(e, true) : setOff(e))} /> },
        { key: 'x', header: '', cell: (e) => <Button size="sm" variant="outline" disabled={locked} onClick={() => setEdit(e)}>Edit</Button> },
      ]} /></Card>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit technician' : 'Add technician'} size="sm" footer={<><Button variant="outline" onClick={() => setEdit(null)}>Close</Button><Button loading={busy === 'save'} onClick={save}>Save</Button></>}>
        <div className="flex flex-col gap-4">
          <Field label="Name" htmlFor="e-n" error={fields.name}><Input id="e-n" value={edit?.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="Mobile number" htmlFor="e-p" error={fields.phone}><Input id="e-p" inputMode="numeric" maxLength={10} value={edit?.phone ?? ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value.replace(/\D/g, '') })} /></Field>
          <Field label="Skill (optional)" htmlFor="e-s" error={fields.skill}><Input id="e-s" value={edit?.skill ?? ''} onChange={(e) => setEdit({ ...edit, skill: e.target.value })} placeholder="For example, chillers" /></Field>
        </div>
      </Dialog>
      <Dialog open={!!off} onClose={() => setOff(null)} title={`Make ${off?.name} inactive?`} size="sm" footer={<><Button variant="outline" onClick={() => setOff(null)}>Keep active</Button><Button variant="danger" loading={busy === 'active'} onClick={async () => { if ((await active(off!, false)).ok) setOff(null) }}>Make inactive</Button></>}>
        <p className="text-sm">Their upcoming jobs come back to you. Choose someone else quickly, or those orders move to another vendor.</p>
      </Dialog>
    </>
  )
}

type InvoiceRow = { number: string; booking: string; title: string; issuedAt: string; base: number; total: number; commissionPct: number; commission: number; payout: number; paymentFlow: 'A' | 'B'; settled: boolean; reference: string | null }
export function Commission() {
  const q = useApi<{ summary: CommissionRow; invoices: InvoiceRow[] }>('/vendor/commission')
  if (q.error) return <LoadError message={q.error.message} />
  if (!q.data) return <Loading />
  const { summary: s, invoices } = q.data
  return (
    <>
      <PageHeader title="Commission and payouts" description="One line for every completed job." />
      <div data-tour="commission" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="To be paid to you" value={s.owedToVendor} format={inr} />
        {s.owedToUs > 0 && <KpiCard label="Commission you owe" value={s.owedToUs} format={inr} />}
        <KpiCard label="Total billed" value={s.billed} format={inr} /><KpiCard label="Total commission" value={s.commission} format={inr} />
      </div>
      <Card><DataTable rows={invoices} rowKey={(i) => i.number} search={(i) => `${i.number} ${i.booking} ${i.title}`} empty="Completed jobs appear here." columns={[
        { key: 'n', header: 'Invoice', cell: (i) => <Link className="text-primary" href={`/vendor/orders/detail?id=${i.booking}`}>{i.number}</Link> }, { key: 'd', header: 'Date', cell: (i) => fmtDateTime(i.issuedAt), sort: (i) => i.issuedAt },
        { key: 'b', header: 'Before GST', cell: (i) => inr(i.base), sort: (i) => i.base }, { key: 'c', header: 'Commission', cell: (i) => `${inr(i.commission)} (${i.commissionPct}%)`, sort: (i) => i.commission },
        { key: 'p', header: 'Your payout', cell: (i) => (i.paymentFlow === 'A' ? inr(i.payout) : 'Customer paid you') }, { key: 's', header: 'Status', cell: (i) => (i.settled ? <Badge tone="success">Settled: {i.reference}</Badge> : <Badge tone="warning">Pending</Badge>) },
      ]} /></Card>
    </>
  )
}

export function Analytics() {
  const [days, setDays] = useState(30)
  const q = useApi<{ summary: { rating: number; ratings: number; acceptanceRate: number; jobs: number; offers: number; accepted: number; rejected: number; expired: number }; series: SeriesPoint[] }>(`/vendor/analytics?from=${addDays(today(), 1 - days)}&period=${days > 90 ? 'month' : days > 30 ? 'week' : 'day'}`)
  const fb = useApi<FeedbackRow[]>('/vendor/feedback')
  if (q.error) return <LoadError message={q.error.message} />
  if (!q.data) return <Loading />
  const s = q.data.summary
  return (
    <>
      <PageHeader title="Analytics and feedback" action={<Select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></Select>} />
      <Card data-tour="analytics" className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        <Stat label="Rating" value={s.ratings ? `${s.rating.toFixed(1)} from ${s.ratings}` : 'No ratings yet'} /><Stat label="Acceptance rate" value={`${s.acceptanceRate}%`} /><Stat label="Orders offered" value={s.offers} /><Stat label="Accepted / rejected / missed" value={`${s.accepted} / ${s.rejected} / ${s.expired}`} />
      </Card>
      <div className="grid gap-6 lg:grid-cols-2"><SeriesChart title="Jobs completed" data={q.data.series} field="completed" /><SeriesChart title="Amount billed" description="Including GST" data={q.data.series} field="actual" money /></div>
      <Card><CardHeader title="Customer feedback" />{!fb.data?.length ? <EmptyState title="No feedback yet" icon={Star} /> : <ul>{fb.data.map((f) => <li key={f.id} className="flex flex-col gap-1.5 border-b border-border p-5 last:border-0"><div className="flex flex-wrap items-center gap-2"><Stars value={f.rating} size="sm" /><span className="text-sm font-medium">{f.title}</span></div>{f.comment && <p className="text-sm">{f.comment}</p>}<div className="flex flex-wrap gap-1.5">{f.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div><span className="text-xs text-muted-foreground">{f.booking} · {fmtDateTime(f.createdAt)}</span></li>)}</ul>}</Card>
    </>
  )
}

export function ProfilePage() {
  const v = useVendor()
  const { run, busy, fields } = useAct()
  const [d, set] = useState(() => businessOf(v))
  return (
    <>
      <PageHeader title="Business profile" description="Changes apply to new orders." />
      <Card className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4"><Stat label="Business" value={v.name} /><Stat label="Contact" value={v.contactName} /><Stat label="GSTIN" value={<span className="break-all">{v.gstin}</span>} /><Stat label="Aadhaar" value={`XXXX XXXX ${v.aadhaarLast4}`} /></Card>
      <Card className="p-5"><form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); run('save', () => api.patch('/vendor/profile', d), 'Profile saved') }}>
        <BusinessFields d={d} set={(p) => set((x) => ({ ...x, ...p }))} errors={fields} />
        <Button type="submit" className="self-start" disabled={v.status !== 'approved'} loading={busy === 'save'}>Save changes</Button>
      </form></Card>
    </>
  )
}
