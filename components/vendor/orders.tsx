'use client'

import { Camera, MapPin, Navigation, Phone, Play, UserRound, Wrench } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { api, fileUrl } from '@/lib/api'
import { ADJUST_REASONS, DECLINE_REASONS, SLOTS } from '@/lib/config'
import { useAct, useApi, useNow, usePublicSettings } from '@/lib/hooks'
import type { VendorOrder, VendorOrderDetail } from '@/lib/types'
import { fmtDate, fmtDateTime, inr, slotStart, toPaise } from '@/lib/utils'
import { Badge, Button, ButtonLink, Card, CardHeader, Check, Dialog, EmptyState, Field, Input, PageHeader, Select, Tabs, Textarea } from '../kit'
import { LoadError, Loading } from '../shell'
import { CountdownRing, PriceBreakdown, StatusBadge } from '../status'
import { useVendor } from './shell'

type Tab = 'new' | 'active' | 'history' | 'missed'
type Missed = { number: string; title: string; date: string; slot: number; status: 'rejected' | 'expired' | 'withdrawn'; reason: string; offeredAt: string }
const EMPTY: Record<Tab, string> = { new: 'New orders appear here. Stay online and keep a technician free.', active: 'Jobs with a technician assigned appear here.', history: 'Finished and cancelled jobs appear here.', missed: 'Orders you rejected or did not answer in time appear here.' }

export function Orders() {
  const [tab, setTab] = useState<Tab>('new')
  const q = useApi<VendorOrder[] | Missed[]>(`/vendor/orders?tab=${tab}`, tab === 'new' ? 5000 : 15_000)
  return (
    <>
      <PageHeader title="Orders" description="Answer new orders before the timer ends." />
      <div data-tour="order-tabs" className="max-w-full self-start"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'new', label: 'New' }, { id: 'active', label: 'Active' }, { id: 'history', label: 'History' }, { id: 'missed', label: 'Missed' }]} /></div>
      {q.error ? <LoadError message={q.error.message} /> : !q.data ? <Loading /> : !q.data.length ? <Card><EmptyState title="Nothing here" description={EMPTY[tab]} /></Card> : (
        <div className="grid gap-3 xl:grid-cols-2">
          {tab === 'missed'
            ? (q.data as Missed[]).map((o) => <Card key={`${o.number}${o.offeredAt}`} className="flex flex-col gap-1 p-4"><div className="flex justify-between gap-2"><span className="font-semibold">{o.title}</span><Badge tone={o.status === 'expired' ? 'danger' : 'neutral'}>{{ expired: 'Missed', rejected: 'Rejected', withdrawn: 'Withdrawn' }[o.status]}</Badge></div><span className="text-sm text-muted-foreground">{o.number} · {fmtDate(o.date)} · {SLOTS[o.slot].label}</span><span className="text-sm">{o.reason}</span></Card>)
            : (q.data as VendorOrder[]).map((o) => <OrderCard key={o.number} o={o} />)}
        </div>
      )}
    </>
  )
}

function Timer({ o }: { o: VendorOrder }) {
  const now = useNow()
  const st = usePublicSettings()
  const at = o.status === 'offered' ? o.acceptBy : o.status === 'accepted' ? o.assignBy : null
  if (!at) return null
  return <CountdownRing deadline={Date.parse(at)} now={now} total={((o.status === 'offered' ? st?.acceptWindowMin : st?.assignmentWindowMin) ?? 10) * 60_000} />
}

export function OrderCard({ o }: { o: VendorOrder }) {
  return (
    <Card brand={o.status === 'offered'} className="flex flex-col gap-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1"><Link href={`/vendor/orders/detail?id=${o.number}`} className="inline-flex items-center font-semibold hover:text-primary">{o.title}</Link><span className="text-sm text-muted-foreground">{o.number} · {fmtDate(o.date)} · {SLOTS[o.slot].label}</span><span className="text-sm text-muted-foreground">{o.locality}, {o.city} · {o.sector}</span><div className="mt-1 flex flex-wrap items-center gap-2"><StatusBadge status={o.status} /><span className="text-sm font-semibold">{inr(o.base)} + GST</span></div></div>
        <Timer o={o} />
      </div>
      <div className="flex flex-wrap gap-2"><OrderActions o={o} /><ButtonLink href={`/vendor/orders/detail?id=${o.number}`} variant="outline">Open</ButtonLink></div>
    </Card>
  )
}

/** Accept, reject and technician choice. Used on the cards and the detail page. */
function OrderActions({ o }: { o: VendorOrder }) {
  const v = useVendor()
  const { run, busy } = useAct()
  const [reject, setReject] = useState(false)
  const [assign, setAssign] = useState(false)
  const [reason, setReason] = useState(DECLINE_REASONS[0])
  const [tech, setTech] = useState('')
  const url = `/vendor/orders/${o.number}`
  const team = v.employees.filter((e) => e.active)
  const locked = v.status !== 'approved'
  return (
    <>
      {o.status === 'offered' && <Button variant="success" disabled={locked} loading={busy === 'accept'} onClick={async () => { if ((await run('accept', () => api.post(`${url}/accept`), 'Order accepted. Now choose a technician.')).ok) setAssign(true) }}>Accept</Button>}
      {o.status === 'accepted' && <Button disabled={locked} onClick={() => setAssign(true)}><UserRound /> Assign technician</Button>}
      {['assigned', 'on_the_way'].includes(o.status) && <Button variant="outline" disabled={locked} onClick={() => setAssign(true)}><UserRound /> Change technician</Button>}
      {['offered', 'accepted'].includes(o.status) && <Button variant="outline" disabled={locked} onClick={() => setReject(true)}>Reject</Button>}
      <Dialog open={reject} onClose={() => setReject(false)} title="Reject this order?" description="It goes to another vendor and lowers your acceptance rate by 1 point." size="sm" footer={<><Button variant="outline" onClick={() => setReject(false)}>Keep order</Button><Button variant="danger" loading={busy === 'reject'} onClick={async () => { if ((await run('reject', () => api.post(`${url}/reject`, { reason }), 'Order rejected')).ok) setReject(false) }}>Reject order</Button></>}>
        <Field label="Reason" htmlFor="rj"><Select id="rj" value={reason} onChange={(e) => setReason(e.target.value)}>{DECLINE_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>
      </Dialog>
      <Dialog open={assign} onClose={() => setAssign(false)} title="Choose a technician" description={`${fmtDate(o.date)} · ${SLOTS[o.slot].label}`} size="sm" footer={<><Button variant="outline" onClick={() => setAssign(false)}>Close</Button><Button disabled={!tech} loading={busy === 'assign'} onClick={async () => { if ((await run('assign', () => api.post(`${url}/assign`, { employeeId: tech }), 'Technician assigned')).ok) setAssign(false) }}>Assign</Button></>}>
        {team.length ? <div role="radiogroup" aria-label="Technician" className="flex flex-col gap-2">{team.map((e) => <button key={e.id} type="button" role="radio" aria-checked={tech === e.id} disabled={o.technician?.id === e.id} onClick={() => setTech(e.id)} className={`flex flex-col rounded-xl border p-3 text-left disabled:opacity-50 ${tech === e.id ? 'ring-brand' : 'border-border'}`}><span className="text-sm font-medium">{e.name}{o.technician?.id === e.id ? ' (current)' : ''}</span><span className="text-xs text-muted-foreground">{e.skill || 'Technician'} · {e.phone}</span></button>)}</div> : <EmptyState title="No active technicians" action={<ButtonLink href="/vendor/team">Add a technician</ButtonLink>} />}
      </Dialog>
    </>
  )
}

export function OrderDetail() {
  const id = useSearchParams().get('id')
  const v = useVendor()
  const { run, busy, fields } = useAct()
  const q = useApi<VendorOrderDetail>(id ? `/vendor/orders/${encodeURIComponent(id)}` : null, 5000)
  const list = useApi<string[]>('/vendor/checklist')
  const [open, setOpen] = useState<'price' | 'repair' | 'done' | null>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState(ADJUST_REASONS[0])
  const [text, setText] = useState('')
  const [ticks, setTicks] = useState<string[]>([])
  const now = useNow(15_000)
  const o = q.data
  if (!id || q.error?.status === 404) return <Card><EmptyState title="Order not found" description="It may have moved to another vendor." action={<ButtonLink href="/vendor/orders">Back to orders</ButtonLink>} /></Card>
  if (!o) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const url = `/vendor/orders/${o.number}`
  const locked = v.status !== 'approved'
  const show = (x: typeof open) => { setAmount(''); setText(''); setTicks([]); setOpen(x) }
  // Closes only the dialog it was sent from: a slow answer must not close one opened since.
  const send = async (path: string, body: object, done: string) => { const from = open; if ((await run(path, () => api.post(`${url}/${path}`, body), done)).ok) setOpen((now) => (now === from ? null : now)) }
  const paise = toPaise(amount)
  const waiting = o.repairs.some((r) => r.status === 'pending')
  // The server has the same rule: a visit opens 24 hours before its slot.
  const early = ['assigned', 'on_the_way'].includes(o.status) && slotStart(o.date, o.slot) - now > 24 * 3600_000
  const canPrice = ['on_the_way', 'in_progress'].includes(o.status) && !['pending', 'approved'].includes(o.adjustment?.status ?? '')
  const canWithdraw = o.status === 'price_pending' || (o.status === 'in_progress' && (waiting || (o.amountDue > 0 && o.repairs.some((r) => r.status === 'approved'))))
  return (
    <>
      <PageHeader eyebrow={`${o.number} · ${o.sector}`} title={o.title} description={<StatusBadge status={o.status} />} action={<Timer o={o} />} />
      <Card className="flex flex-col gap-3 p-4">
        <span className="text-sm font-semibold">{({ offered: 'Accept or reject this order', accepted: 'Choose a technician before the timer ends', assigned: early ? 'Technician chosen. You can start from 24 hours before the visit.' : 'Tell the customer when your technician leaves', on_the_way: 'Start when your technician reaches the site', in_progress: waiting ? 'Waiting for the customer to answer the repair quote' : o.amountDue > 0 ? `Waiting for the customer to pay ${inr(o.amountDue)}` : 'Finish the work, then complete the job', price_pending: o.adjustment?.status === 'approved' ? `New price approved. Waiting for the customer to pay ${inr(o.amountDue)}` : 'Waiting for the customer to approve the new price', invoiced: 'Job complete', cancelled: 'This order was cancelled' } as Record<string, string>)[o.status]}</span>
        <div className="flex flex-wrap gap-2">
          <OrderActions o={o} />
          {o.status === 'assigned' && <Button disabled={locked || early} loading={busy === 'on-the-way'} onClick={() => send('on-the-way', {}, 'Customer told: on the way')}><Navigation /> On the way</Button>}
          {['assigned', 'on_the_way'].includes(o.status) && <Button variant={o.status === 'assigned' ? 'outline' : 'primary'} disabled={locked || early} loading={busy === 'start'} onClick={() => send('start', {}, 'Work started')}><Play /> Start work</Button>}
          {o.status === 'in_progress' && <Button variant="success" disabled={locked || waiting || o.amountDue > 0} onClick={() => show('done')}>Complete job</Button>}
          {canPrice && <Button variant="outline" disabled={locked} onClick={() => show('price')}>Change price</Button>}
          {o.status === 'in_progress' && !waiting && <Button variant="outline" disabled={locked} onClick={() => show('repair')}><Wrench /> Quote a repair</Button>}
          {canWithdraw && <Button variant="outline" disabled={locked} loading={busy === 'withdraw-quote'} onClick={() => send('withdraw-quote', {}, 'Quote withdrawn')}>Withdraw quote</Button>}
          {o.status === 'in_progress' && !locked && <label className="relative inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-medium focus-within:ring-4 focus-within:ring-ring/20 hover:bg-muted"><Camera className="size-4" /> {busy === 'photo' ? 'Uploading…' : 'Add photo'}<input type="file" aria-label="Add job photo" accept="image/jpeg,image/png" disabled={!!busy} className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) run('photo', () => api.upload(`${url}/photos`, f), 'Photo added') }} /></label>}
          {o.invoiceNumber && <Button variant="outline" loading={busy === 'pdf'} onClick={() => run('pdf', () => api.download(`/bookings/${o.number}/invoice.pdf`, `${o.invoiceNumber!.replaceAll('/', '-')}.pdf`))}>Download invoice</Button>}
        </div>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Visit" /><div className="flex flex-col gap-3 p-5 text-sm">
          <span>{fmtDate(o.date)} · {SLOTS[o.slot].label}</span>
          <span className="flex gap-2"><MapPin className="size-4 shrink-0 text-primary" />{o.contact ? `${o.contact.address}, ` : ''}{o.locality}, {o.city}{o.distanceKm != null && ` · ${o.distanceKm.toFixed(1)} km away`}</span>
          {o.contact ? <><span>{o.companyName}</span><a className="flex items-center gap-2 font-medium text-primary" href={`tel:+91${o.contact.phone}`}><Phone className="size-4" /> {o.contact.name}, +91 {o.contact.phone}</a></> : <span className="text-muted-foreground">Customer name, address and phone appear after you accept.</span>}
          {o.technician && <span className="flex items-center gap-2"><UserRound className="size-4 text-primary" /> {o.technician.name}</span>}
          {o.items.map((i) => <span key={i.serviceId} className="text-muted-foreground">{i.equipment}{i.size ? ` · ${i.size}` : ''} × {i.bundle ? i.bundle.reduce((n, b) => n + b.count, 0) : i.qty}</span>)}
          {o.notes && <p className="rounded-xl bg-muted p-3">{o.notes}</p>}
        </div></Card>
        <Card><CardHeader title="Price" description={o.commissionPct != null ? `Platform commission ${o.commissionPct}% before GST${o.commission != null ? `: ${inr(o.commission)}` : ''}` : undefined} /><div className="flex flex-col gap-3 p-5"><PriceBreakdown price={o} gstPct={o.gstPct} />
          {o.adjustment && <p className="rounded-xl bg-muted p-3 text-sm">Price change {inr(o.adjustment.originalBase)} to {inr(o.adjustment.newBase)}: {o.adjustment.status}</p>}
          {o.repairs.map((r) => <p key={r.id} className="rounded-xl bg-muted p-3 text-sm">Repair {inr(r.amount)}, {r.description}: {r.status}</p>)}
        </div></Card>
      </div>
      {o.photos.length > 0 && <Card><CardHeader title="Photos" /><div className="grid grid-cols-3 gap-2 p-5 sm:grid-cols-6">{o.photos.map((p, i) => <a key={p.id} href={fileUrl(p.url)} target="_blank" rel="noreferrer"><img src={fileUrl(p.url)} alt={`Job photo ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" /></a>)}</div></Card>}
      {o.completedAt && <p className="text-sm text-muted-foreground">Completed {fmtDateTime(o.completedAt)}</p>}

      <Dialog open={open === 'price'} onClose={() => setOpen(null)} title="Propose a new price" description={`Current price ${inr(o.base)} + GST. The customer must approve, and only one approved change is possible.`} footer={<><Button variant="outline" onClick={() => setOpen(null)}>Close</Button><Button disabled={!paise} loading={busy === 'adjustment'} onClick={() => send('adjustment', { newBase: paise, reason, details: text }, 'Sent to the customer')}>Send for approval</Button></>}>
        <div className="flex flex-col gap-4"><Field label="New total before GST (₹)" htmlFor="np" error={fields.newBase}><Input id="np" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field><Field label="Reason" htmlFor="nr"><Select id="nr" value={reason} onChange={(e) => setReason(e.target.value)}>{ADJUST_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field><Field label="Details for the customer (optional)" htmlFor="nd2"><Textarea id="nd2" value={text} onChange={(e) => setText(e.target.value)} /></Field></div>
      </Dialog>
      <Dialog open={open === 'repair'} onClose={() => setOpen(null)} title="Quote a repair" description="The customer must approve it. It is added to the same invoice." footer={<><Button variant="outline" onClick={() => setOpen(null)}>Close</Button><Button disabled={!paise || text.trim().length < 3} loading={busy === 'repair'} onClick={() => send('repair', { amount: paise, description: text }, 'Quote sent')}>Send quote</Button></>}>
        <div className="flex flex-col gap-4"><Field label="Amount before GST (₹)" htmlFor="ra" error={fields.amount}><Input id="ra" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field><Field label="What needs repair?" htmlFor="rd" error={fields.description}><Input id="rd" value={text} onChange={(e) => setText(e.target.value)} /></Field></div>
      </Dialog>
      <Dialog open={open === 'done'} onClose={() => setOpen(null)} title="Complete the job" description="This creates the customer's GST invoice and cannot be undone." footer={<><Button variant="outline" onClick={() => setOpen(null)}>Not yet</Button><Button variant="success" disabled={!list.data || ticks.length < list.data.length} loading={busy === 'complete'} onClick={() => send('complete', { checklist: ticks, notes: text }, 'Job completed')}>Complete job</Button></>}>
        <div className="flex flex-col gap-4">{list.data?.map((c) => <Check key={c} label={c} checked={ticks.includes(c)} onChange={(on) => setTicks(on ? [...ticks, c] : ticks.filter((x) => x !== c))} />)}<Field label="Notes and readings (optional)" htmlFor="cn2"><Textarea id="cn2" value={text} onChange={(e) => setText(e.target.value)} /></Field>{o.paymentFlow === 'B' && <p className="rounded-xl bg-warning/12 p-3 text-sm">Collect {inr(o.total)} from the customer before you complete the job.</p>}</div>
      </Dialog>
    </>
  )
}
