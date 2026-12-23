'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, CalendarClock, FileText, MapPin, Phone, RefreshCw, Star, UserRound, Wrench, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { api, fileUrl } from '@/lib/api'
import { CANCEL_REASONS, FEEDBACK_TAGS, SLOTS } from '@/lib/config'
import { useAct, useApi } from '@/lib/hooks'
import type { CustomerBooking } from '@/lib/types'
import { addDays, cn, fmtDate, fmtDateTime, inr, slotStart, today } from '@/lib/utils'
import { Badge, Button, ButtonLink, Card, CardHeader, Dialog, EmptyState, Field, PageHeader, Select, Stars, Textarea } from './kit'
import { usePay } from './pay'
import { LoadError, Loading } from './shell'
import { PriceBreakdown, StatusBadge, Timeline } from './status'

const PAYMENT: Record<string, string> = { pending: 'Not paid yet', paid: 'Paid', pay_later: 'Pay the vendor after the service', refund_pending: 'Refund on its way', refunded: 'Refunded', partial_refund: 'Partly refunded', none: 'Nothing charged' }

export function CustomerBookingDetail() {
  const id = useSearchParams().get('id')
  const q = useApi<CustomerBooking>(id ? `/bookings/${encodeURIComponent(id)}` : null, 5000)
  const { run, busy } = useAct()
  const { pay, paying, dialog } = usePay()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [resOpen, setResOpen] = useState(false)
  const [reason, setReason] = useState(CANCEL_REASONS[0])
  const [newDate, setNewDate] = useState(() => addDays(today(), 2))
  const [newSlot, setNewSlot] = useState(0)
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const refund = useApi<{ allowed: boolean; amount: number; pct: number; rule: string; paid: number; received: number; feeKept: number }>(cancelOpen || q.data?.status === 'awaiting_vendor' ? `/bookings/${id}/cancel-preview` : null)
  const move = useApi<{ allowed: boolean; fee: number; feeWithGst: number; freeHours: number }>(resOpen ? `/bookings/${id}/reschedule-preview` : null)

  const b = q.data
  if (!id || q.error?.status === 404) return <Card><EmptyState title="Booking not found" description="It may belong to another customer account." action={<ButtonLink href="/my-bookings">Back to my bookings</ButtonLink>} /></Card>
  if (!b) return q.error ? <LoadError message={q.error.message} /> : <Loading />
  const url = `/bookings/${b.number}`
  const tech = b.technician as { name: string; phone?: string } | null
  const repair = b.repairs.find((r) => r.status === 'pending')
  const canCancel = ['unpaid', 'new', 'offered', 'accepted', 'assigned', 'on_the_way', 'awaiting_vendor', 'price_pending'].includes(b.status) || (b.status === 'in_progress' && b.adjustment?.status === 'rejected')
  const canReschedule = ['new', 'offered', 'accepted', 'assigned', 'awaiting_vendor'].includes(b.status)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`${b.number} · ${b.sector}`}
        title={b.title}
        description={<span className="flex flex-wrap items-center gap-3"><StatusBadge status={b.status} /><span>Booked {fmtDateTime(b.createdAt)}</span></span>}
        action={
          <>
            {canReschedule && <Button variant="outline" onClick={() => setResOpen(true)}><RefreshCw /> Reschedule</Button>}
            {canCancel && <Button variant="outline" onClick={() => setCancelOpen(true)}><XCircle /> Cancel</Button>}
            {b.invoiceNumber && <Button loading={busy === 'invoice'} onClick={() => run('invoice', () => api.download(`${url}/invoice.pdf`, `${b.invoiceNumber!.replaceAll('/', '-')}.pdf`))}><FileText /> GST invoice</Button>}
          </>
        }
      />

      {b.amountDue > 0 && b.status !== 'completed' && b.status !== 'invoiced' && (
        <Card brand className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-col">
            <span className="font-semibold">{b.status === 'unpaid' ? 'Payment pending' : `Balance to pay: ${inr(b.amountDue)}`}</span>
            <span className="text-sm text-muted-foreground">{b.status === 'unpaid' ? `Your slot is held${b.unpaidUntil ? ` until ${fmtDateTime(b.unpaidUntil)}` : ''}.` : 'The job continues once this is paid.'}</span>
          </div>
          <Button loading={paying} onClick={() => pay(b.number)}>Pay {inr(b.amountDue)}</Button>
        </Card>
      )}
      {dialog}
      {b.status === 'awaiting_vendor' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-destructive/40 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 text-destructive" />
            <div className="flex flex-col">
              <span className="font-semibold">No vendor is available in range right now</span>
              <span className="text-sm text-muted-foreground">Our team has been alerted. You can try another slot or cancel{refund.data?.paid ? (refund.data.pct === 100 ? ' with a full refund' : `. Your refund would be ${inr(refund.data.amount)} (${refund.data.pct}%)`) : ''}.</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setResOpen(true)}>Try another slot</Button>
            <Button variant="danger" onClick={() => setCancelOpen(true)}>{refund.data?.paid && refund.data.pct === 100 ? 'Cancel with full refund' : 'Cancel booking'}</Button>
          </div>
        </Card>
      )}
      {b.adjustment?.status === 'pending' && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <Card brand className="flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <Badge tone="warning" className="self-start">Your approval is needed</Badge>
                <h2 className="text-lg font-semibold">Vendor proposed an adjusted price after inspection</h2>
                <p className="text-sm text-muted-foreground">{b.adjustment.reason}{b.adjustment.details ? ` · ${b.adjustment.details}` : ''}</p>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-muted-foreground line-through">{inr(b.adjustment.originalBase)}</span>
                <span className="font-heading text-2xl font-bold">{inr(b.adjustment.newBase)}</span>
                <span className="text-xs text-muted-foreground">+ GST</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="success" loading={busy === 'adjtrue'} onClick={() => run('adjtrue', () => api.post(`${url}/adjustment/respond`, { approve: true }), 'New price approved')}>Approve new price</Button>
              <Button variant="outline" loading={busy === 'adjfalse'} onClick={() => run('adjfalse', () => api.post(`${url}/adjustment/respond`, { approve: false }), 'Original price kept')}>Reject, keep original scope</Button>
            </div>
          </Card>
        </motion.div>
      )}
      {b.adjustment?.status === 'rejected' && b.status === 'in_progress' && (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">You rejected the adjusted price. The vendor continues with the original scope, or you can cancel for a partial refund.</p>
      )}
      {repair && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-warning/50 p-4">
          <div className="flex items-start gap-3">
            <Wrench className="mt-0.5 size-5 text-warning" />
            <div className="flex flex-col">
              <span className="font-semibold">Repair quote: {inr(repair.amount)} + GST</span>
              <span className="text-sm text-muted-foreground">{repair.description}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="success" loading={busy === 'reptrue'} onClick={() => run('reptrue', () => api.post(`${url}/repair/respond`, { approve: true }), 'Repair approved')}>Approve repair</Button>
            <Button variant="outline" loading={busy === 'repfalse'} onClick={() => run('repfalse', () => api.post(`${url}/repair/respond`, { approve: false }), 'Repair declined')}>Decline</Button>
          </div>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Progress" />
            <div className="p-5"><Timeline booking={b} log={b.timeline} /></div>
          </Card>
          {b.status === 'invoiced' && (
            <Card>
              <CardHeader title="Rate this service" description="Your rating updates the vendor's ranking for future matches." />
              <div className="flex flex-col gap-4 p-5">
                {b.rating ? (
                  <div className="flex flex-col gap-2"><Stars value={b.rating} /><p className="text-sm text-muted-foreground">Thank you for your rating.</p></div>
                ) : (
                  <>
                    <Stars value={rating} onChange={setRating} size="lg" />
                    <div className="flex flex-wrap gap-2">
                      {FEEDBACK_TAGS.map((t) => (
                        <button key={t} type="button" aria-pressed={tags.includes(t)} onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))} className={cn('rounded-full border px-3 py-1 text-sm transition', tags.includes(t) ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/40')}>
                          {t}
                        </button>
                      ))}
                    </div>
                    <Field label="Comment (optional)" htmlFor="fbc">
                      <Textarea id="fbc" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
                    </Field>
                    <Button className="self-start" disabled={!rating} loading={busy === 'rate'} onClick={() => run('rate', () => api.post(`${url}/feedback`, { rating, tags, comment }), 'Thank you for your rating')}><Star /> Submit rating</Button>
                  </>
                )}
              </div>
            </Card>
          )}
          {b.completion && (
            <Card>
              <CardHeader title="Completion report" />
              <div className="flex flex-col gap-3 p-5 text-sm">
                <ul className="flex flex-col gap-1">{b.completion.checklist.map((c) => <li key={c} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-success" />{c}</li>)}</ul>
                {b.completion.notes && <p className="text-muted-foreground">{b.completion.notes}</p>}
                {b.photos.length > 0 && <div className="grid grid-cols-3 gap-2">{b.photos.map((p, i) => <a key={p.id} href={fileUrl(p.url)} target="_blank" rel="noreferrer"><img src={fileUrl(p.url)} alt={`Job photo ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" /></a>)}</div>}
              </div>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title="Visit" />
            <div className="flex flex-col gap-3 p-5 text-sm">
              <span className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" /> {fmtDate(b.date)} · {SLOTS[b.slot].label}</span>
              <span className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-primary" /> {b.address}, {b.locality}, {b.city}</span>
              <span className="flex items-center gap-2"><Phone className="size-4 text-primary" /> {b.contactName} · {b.contactPhone}</span>
              <div className="flex flex-col gap-1 border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">Vendor</span>
                <span className="font-semibold">{b.vendor ? b.vendor.name : ['cancelled', 'expired'].includes(b.status) ? 'None' : b.status === 'unpaid' ? 'Found after payment' : b.status === 'awaiting_vendor' ? 'Not found yet' : 'Finding the nearest vendor…'}</span>
                {b.vendor && b.vendor.rating > 0 && <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Stars value={b.vendor.rating} size="sm" /> {b.vendor.rating.toFixed(1)}</span>}
                {b.vendor && <a href={`tel:+91${b.vendor.mobile}`} className="inline-flex items-center text-sm font-medium text-primary">Call +91 {b.vendor.mobile}</a>}
              </div>
              {tech && <span className="flex items-center gap-2"><UserRound className="size-4 text-primary" /> {tech.name}{tech.phone && <a href={`tel:+91${tech.phone}`} className="inline-flex items-center font-medium text-primary">Call</a>}</span>}
              {b.items.map((i) => <span key={i.serviceId} className="text-xs text-muted-foreground">{i.equipment}{i.size ? ` · ${i.size}` : ''}</span>)}
            </div>
          </Card>
          <Card>
            <CardHeader title="Payment" description={PAYMENT[b.paymentStatus] ?? b.paymentStatus} />
            <div className="p-5">
              <PriceBreakdown price={b} gstPct={b.gstPct} />
              {b.cancel && <p className="mt-3 rounded-xl bg-muted p-3 text-sm">Cancelled: {b.cancel.reason}</p>}
              {b.refunds.map((r, i) => <p key={i} className="mt-2 rounded-xl bg-muted p-3 text-sm">Refund {inr(r.amount)}: {r.status === 'processed' ? 'sent to your bank or UPI, usually 5 to 7 working days' : 'being processed'}. <span className="text-muted-foreground">{r.reason}.</span></p>)}
            </div>
          </Card>
        </div>
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Cancel ${b.number}?`}
        description={refund.data?.rule ?? 'Checking your refund…'}
        footer={<><Button variant="outline" onClick={() => setCancelOpen(false)}>Keep booking</Button><Button variant="danger" disabled={!refund.data} loading={busy === 'cancel'} onClick={async () => { if ((await run('cancel', () => api.post(`${url}/cancel`, { reason, expectedRefund: refund.data!.amount }), 'Booking cancelled')).ok) setCancelOpen(false) }}>Cancel booking</Button></>}
      >
        <div className="flex flex-col gap-4">
          <Field label="Reason" htmlFor="cr">
            <Select id="cr" value={reason} onChange={(e) => setReason(e.target.value)}>{CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
          </Field>
          <div className="flex flex-col gap-2 rounded-xl bg-secondary p-4 text-sm">
            {!!refund.data?.received && <div className="flex justify-between gap-3"><span>You paid</span><span>{inr(refund.data.received)}</span></div>}
            {!!refund.data?.feeKept && <div className="flex justify-between gap-3"><span>Reschedule fee, not refunded</span><span>−{inr(refund.data.feeKept)}</span></div>}
            {!!refund.data?.paid && <div className="flex justify-between gap-3"><span>Refund rate</span><span>{refund.data.pct}% of {inr(refund.data.paid)}</span></div>}
            <div className="flex items-baseline justify-between gap-3"><span className="font-medium">Refund you will receive</span><span className="font-heading text-2xl font-bold">{refund.data ? inr(refund.data.amount) : '…'}</span></div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={resOpen}
        onClose={() => setResOpen(false)}
        title="Reschedule booking"
        description={!move.data ? 'Checking…' : move.data.fee ? `Your current visit is less than ${move.data.freeHours} hours away, so moving it costs ${inr(move.data.feeWithGst)} (${inr(move.data.fee)} + GST), whichever new date you choose.` : 'No fee for this change.'}
        footer={<><Button variant="outline" onClick={() => setResOpen(false)}>Close</Button><Button disabled={!move.data} loading={busy === 'move'} onClick={async () => { if ((await run('move', () => api.post(`${url}/reschedule`, { date: newDate, slot: newSlot, expectedFee: move.data!.feeWithGst }), 'Booking rescheduled')).ok) setResOpen(false) }}>Confirm{move.data?.fee ? ` (+${inr(move.data.feeWithGst)})` : ''}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New date" htmlFor="nd">
            <Select id="nd" value={newDate} onChange={(e) => setNewDate(e.target.value)}>
              {Array.from({ length: 14 }, (_, i) => addDays(today(), i)).map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </Select>
          </Field>
          <Field label="New slot" htmlFor="ns">
            <Select id="ns" value={newSlot} onChange={(e) => setNewSlot(Number(e.target.value))}>
              {SLOTS.map((s) => <option key={s.id} value={s.id} disabled={newDate <= today() && slotStart(newDate, s.id) < q.dataUpdatedAt}>{s.label}</option>)}
            </Select>
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">Current: {fmtDate(b.date)} · {SLOTS[b.slot].label}. If your technician is busy in the new slot, we find you another vendor.</p>
        </div>
      </Dialog>
      <Link href="/my-bookings" className="inline-flex items-center text-sm font-medium text-primary">Back to my bookings</Link>
    </div>
  )
}
