'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { api, fileUrl, qs } from '@/lib/api'
import { SLOTS } from '@/lib/config'
import { useAct, useApi, useCities } from '@/lib/hooks'
import type { AdminBooking, AdminBookingRow, BookingStatus, Candidate } from '@/lib/types'
import { fmtDate, fmtDateTime, inr } from '@/lib/utils'
import { DataTable } from '../data-table'
import { Badge, Button, ButtonLink, Card, CardHeader, Dialog, Field, Input, PageHeader, Select, Stat } from '../kit'
import { LoadError, Loading } from '../shell'
import { LogList, PriceBreakdown, STATUS, StatusBadge } from '../status'

export function Bookings() {
  const params = useSearchParams()
  const id = params.get('id')
  return id ? <Detail id={id} /> : <List key={params.get('attention') ?? ''} attention={params.get('attention') === '1'} />
}
function List({ attention }: { attention: boolean }) {
  const router = useRouter()
  const cities = useCities()
  const [text, setText] = useState('')
  const [f, setF] = useState({ q: '', status: '', cityId: '', attention: attention ? '1' : '', page: 1 })
  useEffect(() => { const t = setTimeout(() => setF((x) => (x.q === text ? x : { ...x, q: text, page: 1 })), 300); return () => clearTimeout(t) }, [text])
  const q = useApi<{ total: number; pageSize: number; items: AdminBookingRow[] }>(`/admin/bookings${qs(f)}`, 15_000)
  if (q.error) return <LoadError message={q.error.message} />
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / (q.data?.pageSize ?? 1)))
  return (
    <>
      <PageHeader title="Bookings" description={q.data ? `${q.data.total} found` : undefined} />
      <Card data-tour="bookings">
        <div className="grid gap-2 border-b border-border p-4 sm:grid-cols-4">
          <Input aria-label="Search bookings" placeholder="Booking number or company" value={text} onChange={(e) => setText(e.target.value)} />
          <Select aria-label="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}><option value="">All statuses</option>{Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select>
          <Select aria-label="City" value={f.cityId} onChange={(e) => setF({ ...f, cityId: e.target.value, page: 1 })}><option value="">All cities</option>{cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          <Select aria-label="Attention" value={f.attention} onChange={(e) => setF({ ...f, attention: e.target.value, page: 1 })}><option value="">All bookings</option><option value="1">Needs attention</option></Select>
        </div>
        <DataTable loading={!q.data} rows={q.data?.items ?? []} pageSize={50} rowKey={(b) => b.number} onRowClick={(b) => router.push(`/admin/bookings?id=${b.number}`)} empty="No bookings match." columns={[
          { key: 'n', header: 'Booking', cell: (b) => <span>{b.number}<span className="block text-xs font-normal text-muted-foreground">{b.title}</span></span> }, { key: 'c', header: 'Customer', cell: (b) => <span>{b.companyName}<span className="block text-xs text-muted-foreground">{b.locality}, {b.city}</span></span> },
          { key: 'w', header: 'Visit', cell: (b) => `${fmtDate(b.date)}, ${SLOTS[b.slot].label}` }, { key: 'v', header: 'Vendor', cell: (b) => b.vendorName ?? 'None' }, { key: 't', header: 'Total', cell: (b) => inr(b.total) }, { key: 's', header: 'Status', cell: (b) => <span className="inline-flex flex-wrap justify-end gap-1"><StatusBadge status={b.status} />{b.needsAttention && <Badge tone="danger">Needs you</Badge>}</span> },
        ]} />
        {pages > 1 && <div className="flex items-center justify-between border-t border-border p-3 text-sm"><Button size="sm" variant="outline" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>Newer</Button><span>Page {f.page} of {pages}</span><Button size="sm" variant="outline" disabled={f.page >= pages} onClick={() => setF({ ...f, page: f.page + 1 })}>Older</Button></div>}
      </Card>
    </>
  )
}
function Detail({ id }: { id: string }) {
  const q = useApi<AdminBooking>(`/admin/bookings/${encodeURIComponent(id)}`, 8000)
  const { run, busy } = useAct()
  const [open, setOpen] = useState<'move' | 'cancel' | null>(null)
  const [reason, setReason] = useState('')
  const [pick, setPick] = useState('')
  const c = useApi<Candidate[]>(open === 'move' ? `/admin/bookings/${encodeURIComponent(id)}/candidates` : null)
  const b = q.data
  if (!b) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const url = `/admin/bookings/${b.number}`
  const early: BookingStatus[] = ['new', 'offered', 'accepted', 'assigned', 'on_the_way', 'awaiting_vendor']
  const canMove = early.includes(b.status) || (['in_progress', 'price_pending'].includes(b.status) && !!b.needsAttention)
  const ended = ['completed', 'invoiced', 'cancelled', 'expired'].includes(b.status)
  const chosen = c.data?.find((x) => x.vendorId === pick)
  return (
    <>
      <PageHeader eyebrow={`${b.number} · ${b.sector}`} title={b.title} description={<StatusBadge status={b.status} />} action={<><ButtonLink href="/admin/bookings" variant="ghost">Back</ButtonLink>{canMove && <Button onClick={() => { setPick(''); setOpen('move') }}>Move to a vendor</Button>}{!ended && <Button variant="danger" onClick={() => setOpen('cancel')}>Cancel booking</Button>}{b.invoiceNumber && <Button variant="outline" loading={busy === 'pdf'} onClick={() => run('pdf', () => api.download(`/bookings/${b.number}/invoice.pdf`, `${b.invoiceNumber!.replaceAll('/', '-')}.pdf`))}>Invoice</Button>}</>} />
      {(b.needsAttention || b.status === 'awaiting_vendor') && <Card role="alert" className="border-destructive/40 p-4 text-sm font-medium text-destructive">{b.needsAttention ?? 'No vendor is available. Move it to a vendor yourself, or cancel with a full refund.'}</Card>}
      <Card className="grid grid-cols-2 gap-4 p-5 lg:grid-cols-4">
        <Stat label="Visit" value={`${fmtDate(b.date)}, ${SLOTS[b.slot].label}`} /><Stat label="Customer" value={<>{b.companyName}<br />{b.contactName}, <a className="text-primary" href={`tel:+91${b.contactPhone}`}>{b.contactPhone}</a></>} /><Stat label="Site" value={`${b.address}, ${b.locality}, ${b.city}`} /><Stat label="Vendor" value={b.vendor ? <>{b.vendor.name}<br /><a className="text-primary" href={`tel:+91${b.vendor.mobile}`}>{b.vendor.mobile}</a></> : 'None'} />
        <Stat label="Technician" value={b.technician ? `${b.technician.name}, ${b.technician.phone}` : 'None'} /><Stat label="Answer or assign by" value={b.acceptBy || b.assignBy ? fmtDateTime((b.acceptBy ?? b.assignBy)!) : '–'} /><Stat label="Commission" value={b.commission != null ? `${inr(b.commission)} (${b.commissionPct}%)` : b.commissionPct != null ? `${b.commissionPct}%` : '–'} /><Stat label="Balance due" value={b.amountDue > 0 ? inr(b.amountDue) : 'None'} />
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <Card><CardHeader title="Price" /><div className="flex flex-col gap-3 p-5"><PriceBreakdown price={b} gstPct={b.gstPct} />{b.adjustment && <p className="rounded-xl bg-muted p-3 text-sm">Price change {inr(b.adjustment.originalBase)} to {inr(b.adjustment.newBase)}, {b.adjustment.status}: {b.adjustment.reason}</p>}</div></Card>
          <Card><CardHeader title="Payments and refunds" /><ul className="flex flex-col gap-2 p-5 text-sm">
            {!b.payments.length && <li className="text-muted-foreground">No payments yet.</li>}
            {b.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-2"><span>{inr(p.amount)} received, {p.method}</span><span className="break-all text-xs text-muted-foreground">{p.gatewayPaymentId} · {fmtDateTime(p.createdAt)}</span></li>)}
            {b.refunds.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted p-3"><span>Refund {inr(r.amount)}: {r.reason}{r.lastError && r.status !== 'processed' && <span className="block text-xs text-destructive">{r.lastError}</span>}</span><span className="flex items-center gap-2"><Badge tone={r.status === 'processed' ? 'success' : r.status === 'failed' ? 'danger' : 'warning'}>{r.status}</Badge>{r.status === 'failed' && <Button size="sm" loading={busy === 'retry'} onClick={() => run('retry', () => api.post(`/admin/refunds/${r.id}/retry`), 'Refund will be tried again')}>Retry</Button>}</span></li>)}
          </ul></Card>
          <Card><CardHeader title="Vendors asked" /><ul className="flex flex-col gap-2 p-5 text-sm">{!b.offers.length && <li className="text-muted-foreground">None yet.</li>}{b.offers.map((o, i) => <li key={i} className="flex flex-wrap justify-between gap-2"><span>{o.vendor} · {o.distanceKm.toFixed(1)} km{o.reason && ` · ${o.reason}`}</span><Badge>{o.status}</Badge></li>)}</ul></Card>
          {b.photos.length > 0 && <Card><CardHeader title="Photos" /><div className="grid grid-cols-3 gap-2 p-5">{b.photos.map((p, i) => <a key={p.id} href={fileUrl(p.url)} target="_blank" rel="noreferrer"><img src={fileUrl(p.url)} alt={`Job photo ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" /></a>)}</div></Card>}
        </div>
        <Card><CardHeader title="Everything that happened" /><div className="p-5"><LogList entries={b.activity} /></div></Card>
      </div>
      <Dialog open={open === 'move'} onClose={() => setOpen(null)} title="Move to a vendor" description="Best match first. The vendor gets a new timer to accept." size="lg" footer={<><Button variant="outline" onClick={() => setOpen(null)}>Close</Button><Button disabled={!chosen} loading={busy === 'move'} onClick={async () => { if ((await run('move', () => api.post(`${url}/reassign`, { vendorId: pick }), 'Offered to the vendor')).ok) setOpen(null) }}>{chosen && !chosen.eligible ? 'Move anyway' : 'Move booking'}</Button></>}>
        <div role="radiogroup" aria-label="Vendor" className="flex flex-col gap-2">{!c.data && <Loading />}{c.data?.length === 0 && <p className="text-sm">There are no approved vendors yet.</p>}{c.data?.map((x) => <button key={x.vendorId} type="button" role="radio" aria-checked={pick === x.vendorId} disabled={x.reasons.includes('Suspended') || (x.vendorId === b.vendor?.id && ['offered', 'accepted'].includes(b.status))} onClick={() => setPick(x.vendorId)} className={`flex flex-col gap-1 rounded-xl border p-3 text-left text-sm disabled:opacity-50 ${pick === x.vendorId ? 'ring-brand' : 'border-border'}`}><span className="flex flex-wrap justify-between gap-2"><span className="font-medium">{x.name}</span><span>{x.distance.toFixed(1)} km</span></span><span className="text-xs text-muted-foreground">Rating {x.rating ? x.rating.toFixed(1) : 'new'} · {x.acceptanceRate}% acceptance · {x.jobsCompleted} jobs · {Math.max(0, x.free)} free</span>{!x.eligible && <span className="text-xs text-warning">{x.reasons.join(', ')}</span>}</button>)}</div>
      </Dialog>
      <Dialog open={open === 'cancel'} onClose={() => setOpen(null)} title={`Cancel ${b.number}?`} description="The customer gets a full refund of everything paid." footer={<><Button variant="outline" onClick={() => setOpen(null)}>Keep booking</Button><Button variant="danger" disabled={reason.trim().length < 3} loading={busy === 'cancel'} onClick={async () => { if ((await run('cancel', () => api.post(`${url}/cancel`, { reason }), 'Booking cancelled')).ok) setOpen(null) }}>Cancel and refund</Button></>}><Field label="Reason (the customer sees this)" htmlFor="ac"><Input id="ac" value={reason} onChange={(e) => setReason(e.target.value)} /></Field></Dialog>
    </>
  )
}
