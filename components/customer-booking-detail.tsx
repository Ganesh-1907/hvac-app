'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, CalendarClock, FileText, MapPin, Phone, RefreshCw, Star, UserRound, Wrench, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { bookingTitle, cancelBooking, payBooking, reschedule, respondAdjustment, respondRepair, submitFeedback, vendorName } from '@/lib/actions'
import { CANCEL_REASONS, FEEDBACK_TAGS, SLOTS } from '@/lib/config'
import { refundPreview, rescheduleFee } from '@/lib/pricing'
import { useNow, useStore } from '@/lib/store'
import { addDays, cn, dateKey, fmtDate, fmtDateTime, inr, maskPhone, slotStart } from '@/lib/utils'
import { Badge, Button, ButtonLink, Card, CardHeader, Dialog, EmptyState, Field, PageHeader, Select, Stars, Textarea } from './kit'
import { LogList, PriceBreakdown, StatusBadge, Timeline } from './status'

export function CustomerBookingDetail({ id }: { id: string }) {
  const { data, session, act } = useStore()
  const now = useNow(5000)
  const b = data.bookings.find((x) => x.id === id && x.customerId === session.customerId)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [resOpen, setResOpen] = useState(false)
  const [reason, setReason] = useState(CANCEL_REASONS[0])
  const [newDate, setNewDate] = useState(addDays(dateKey(Date.now()), 2))
  const [newSlot, setNewSlot] = useState(0)
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState('')

  if (!b) return <Card><EmptyState title="Booking not found" description="It may belong to another customer account." action={<ButtonLink href="/my-bookings">Back to my bookings</ButtonLink>} /></Card>

  const log = data.log.filter((l) => l.bookingId === b.id)
  const vendor = b.vendorId && b.status !== 'offered' ? data.vendors.find((v) => v.id === b.vendorId) : undefined
  const tech = data.employees.find((e) => e.id === b.employeeId)
  const sector = data.sectors.find((s) => s.id === b.sectorId)
  const canCancel = ['unpaid', 'new', 'offered', 'accepted', 'assigned', 'on_the_way', 'awaiting_vendor'].includes(b.status) || (b.status === 'in_progress' && b.adjustment?.status === 'rejected')
  const canReschedule = ['new', 'offered', 'accepted', 'assigned', 'awaiting_vendor'].includes(b.status)
  const refund = refundPreview(data, b, now)
  const fee = rescheduleFee(data, b, now)
  const feedback = data.feedback.find((f) => f.id === b.feedbackId)
  const invoice = data.invoices.find((i) => i.id === b.invoiceId)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`${b.id} · ${sector?.name}`}
        title={bookingTitle(data, b)}
        description={<span className="flex flex-wrap items-center gap-3"><StatusBadge status={b.status} /><span>Booked {fmtDateTime(b.createdAt)}</span></span>}
        action={
          <>
            {canReschedule && <Button variant="outline" onClick={() => setResOpen(true)}><RefreshCw /> Reschedule</Button>}
            {canCancel && <Button variant="outline" onClick={() => setCancelOpen(true)}><XCircle /> Cancel</Button>}
            {invoice && <ButtonLink href={`/invoice/${invoice.id}`}><FileText /> GST invoice</ButtonLink>}
          </>
        }
      />

      {b.status === 'unpaid' && (
        <Card brand className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-col">
            <span className="font-semibold">{b.paymentStatus === 'failed' ? 'Payment failed' : 'Payment pending'}</span>
            <span className="text-sm text-muted-foreground">This booking is held for 15 minutes{b.unpaidUntil ? `, until ${fmtDateTime(b.unpaidUntil)}` : ''}.</span>
          </div>
          <div className="flex gap-2">
            {['UPI', 'Card'].map((m) => <Button key={m} variant={m === 'UPI' ? 'primary' : 'outline'} onClick={() => act((d, c) => payBooking(d, c, b.id, m))}>Pay {inr(b.price.total)} via {m}</Button>)}
          </div>
        </Card>
      )}
      {b.status === 'awaiting_vendor' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-destructive/40 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 text-destructive" />
            <div className="flex flex-col">
              <span className="font-semibold">No vendor is available in range right now</span>
              <span className="text-sm text-muted-foreground">Our team has been alerted. You can try another slot or cancel with a full refund.</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setResOpen(true)}>Try another slot</Button>
            <Button variant="danger" onClick={() => setCancelOpen(true)}>Cancel with full refund</Button>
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
                <span className="text-muted-foreground line-through">{inr(b.adjustment.original)}</span>
                <span className="font-heading text-2xl font-bold">{inr(b.adjustment.amount)}</span>
                <span className="text-xs text-muted-foreground">+ GST</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="success" onClick={() => act((d, c) => respondAdjustment(d, c, b.id, true))}>Approve new price</Button>
              <Button variant="outline" onClick={() => act((d, c) => respondAdjustment(d, c, b.id, false))}>Reject, keep original scope</Button>
            </div>
          </Card>
        </motion.div>
      )}
      {b.adjustment?.status === 'rejected' && b.status === 'in_progress' && (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">You rejected the adjusted price. The vendor continues with the original scope, or you can cancel with an {data.settings.afterAcceptRefundPct}% refund.</p>
      )}
      {b.repair?.status === 'pending' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-warning/50 p-4">
          <div className="flex items-start gap-3">
            <Wrench className="mt-0.5 size-5 text-warning" />
            <div className="flex flex-col">
              <span className="font-semibold">Repair quote: {inr(b.repair.amount)} + GST</span>
              <span className="text-sm text-muted-foreground">{b.repair.description}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="success" onClick={() => act((d, c) => respondRepair(d, c, b.id, true))}>Approve repair</Button>
            <Button variant="outline" onClick={() => act((d, c) => respondRepair(d, c, b.id, false))}>Decline</Button>
          </div>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Progress" />
            <div className="p-5"><Timeline booking={b} log={log} /></div>
          </Card>
          {['completed', 'invoiced'].includes(b.status) && (
            <Card>
              <CardHeader title="Rate this service" description="Your rating updates the vendor's ranking for future matches." />
              <div className="flex flex-col gap-4 p-5">
                {feedback ? (
                  <div className="flex flex-col gap-2">
                    <Stars value={feedback.rating} />
                    {feedback.tags.length > 0 && <div className="flex flex-wrap gap-1.5">{feedback.tags.map((t) => <Badge key={t} tone="primary">{t}</Badge>)}</div>}
                    {feedback.comment && <p className="text-sm text-muted-foreground">{feedback.comment}</p>}
                    <p className="text-xs text-muted-foreground">Submitted {fmtDateTime(feedback.at)}</p>
                  </div>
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
                    <Button className="self-start" disabled={!rating} onClick={() => act((d, c) => submitFeedback(d, c, b.id, rating, tags, comment))}><Star /> Submit rating</Button>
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
                {b.completion.photos.length > 0 && <div className="flex flex-wrap gap-2">{b.completion.photos.map((p) => <Badge key={p}>{p}</Badge>)}</div>}
              </div>
            </Card>
          )}
          <Card>
            <CardHeader title="Activity" />
            <div className="p-5"><LogList entries={log} /></div>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <Card>
            <CardHeader title="Visit" />
            <div className="flex flex-col gap-3 p-5 text-sm">
              <span className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" /> {fmtDate(b.date)} · {SLOTS[b.slot].label}</span>
              <span className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-primary" /> {b.address}, {b.locality}, {b.city}</span>
              <span className="flex items-center gap-2"><Phone className="size-4 text-primary" /> {b.contactName} · {maskPhone(b.contactPhone)}</span>
              <div className="flex flex-col gap-1 border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">Vendor</span>
                <span className="font-semibold">{vendor ? vendor.name : b.status === 'awaiting_vendor' ? 'Not found yet' : 'Matching nearest vendor…'}</span>
                {vendor && <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Stars value={vendor.rating} size="sm" /> {vendor.rating.toFixed(1)} · {vendor.jobsCompleted} jobs</span>}
              </div>
              {tech && <span className="flex items-center gap-2"><UserRound className="size-4 text-primary" /> {tech.name} · {tech.skill}</span>}
              {b.items.map((i) => <span key={i.serviceId} className="text-xs text-muted-foreground">{i.equipment}{i.size ? ` · ${i.size}` : ''}</span>)}
            </div>
          </Card>
          <Card>
            <CardHeader title="Payment" description={b.paymentMethod ? `${b.paymentMethod} · ${b.paymentStatus.replace('_', ' ')}` : b.paymentStatus.replace('_', ' ')} />
            <div className="p-5">
              <PriceBreakdown price={b.price} gstPct={data.settings.gst} />
              {b.cancel && <p className="mt-3 rounded-xl bg-muted p-3 text-sm">Refund {inr(b.cancel.refund)} ({b.cancel.refundPct}%) · {b.cancel.reason}</p>}
            </div>
          </Card>
        </div>
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title={`Cancel ${b.id}?`}
        description={refund.rule}
        footer={<><Button variant="outline" onClick={() => setCancelOpen(false)}>Keep booking</Button><Button variant="danger" onClick={() => { const r = act((d, c) => cancelBooking(d, c, b.id, reason, 'customer')); if (r.ok) setCancelOpen(false) }}>Cancel booking</Button></>}
      >
        <div className="flex flex-col gap-4">
          <Field label="Reason" htmlFor="cr">
            <Select id="cr" value={reason} onChange={(e) => setReason(e.target.value)}>{CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
          </Field>
          <div className="flex items-baseline justify-between rounded-xl bg-secondary p-4">
            <span className="text-sm">Refund you will receive</span>
            <span className="font-heading text-2xl font-bold">{inr(b.adjustment?.status === 'rejected' && b.paymentStatus === 'paid' ? Math.round((b.price.total * Math.max(refund.pct, data.settings.afterAcceptRefundPct)) / 100) : refund.amount)}</span>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={resOpen}
        onClose={() => setResOpen(false)}
        title="Reschedule booking"
        description={fee ? `Less than ${data.settings.freeRescheduleHours}h before the slot: a ${inr(fee)} fee applies.` : `Free, since it is more than ${data.settings.freeRescheduleHours}h before the slot.`}
        footer={<><Button variant="outline" onClick={() => setResOpen(false)}>Close</Button><Button disabled={slotStart(newDate, newSlot) < now} onClick={() => { const r = act((d, c) => reschedule(d, c, b.id, newDate, newSlot)); if (r.ok) setResOpen(false) }}>Confirm{fee ? ` (+${inr(fee)})` : ''}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New date" htmlFor="nd">
            <Select id="nd" value={newDate} onChange={(e) => setNewDate(e.target.value)}>
              {Array.from({ length: 14 }, (_, i) => addDays(dateKey(now), i)).map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </Select>
          </Field>
          <Field label="New slot" htmlFor="ns">
            <Select id="ns" value={newSlot} onChange={(e) => setNewSlot(Number(e.target.value))}>
              {SLOTS.map((s) => <option key={s.id} value={s.id} disabled={slotStart(newDate, s.id) < now}>{s.label}</option>)}
            </Select>
          </Field>
          <p className="text-xs text-muted-foreground sm:col-span-2">Current: {fmtDate(b.date)} · {SLOTS[b.slot].label}. If your technician is busy in the new slot, the booking is re-matched with {vendorName(data, b.vendorId) === 'Unassigned' ? 'a vendor' : 'another vendor'}.</p>
        </div>
      </Dialog>
      <Link href="/my-bookings" className="text-sm font-medium text-primary">Back to my bookings</Link>
    </div>
  )
}
