import { CITIES, SLOTS } from './config'
import { ACTIVE_JOB, acceptDeadline, assignDeadline, employeeBusy, minuteMs, rankVendors } from './matching'
import { commissionPct, priceItems, refundPreview, rescheduleFee, withBase } from './pricing'
import type { Booking, BookingItem, BookingStatus, Ctx, Data, Doc, LogEntry, Notification, Result, Role, Service, Settings, Vendor } from './types'
import { addDays, dateKey, fyLabel, slotStart, uid } from './utils'

const ok = (message?: string, id?: string): Result => ({ ok: true, message, id })
const fail = (message: string): Result => ({ ok: false, message })

export function log(d: Data, ctx: Ctx, e: Omit<LogEntry, 'id' | 'at' | 'actor'>) {
  d.log.unshift({ id: uid('log'), at: ctx.now, actor: ctx.actor, ...e })
  if (d.log.length > 3000) d.log.length = 3000
}
export function notify(d: Data, ctx: Ctx, role: Role, targetId: string | undefined, title: string, body: string, href?: string) {
  const n: Notification = { id: uid('ntf'), at: ctx.now, role, targetId, title, body, read: false, href }
  d.notifications.unshift(n)
  if (d.notifications.length > 400) d.notifications.length = 400
}
export const vendorName = (d: Data, id?: string) => d.vendors.find((v) => v.id === id)?.name ?? 'Unassigned'
export const customerName = (d: Data, id?: string) => d.customers.find((c) => c.id === id)?.name ?? 'Customer'
export const serviceName = (d: Data, id: string) => d.services.find((s) => s.id === id)?.name ?? id
export const bookingTitle = (d: Data, b: Booking) => serviceName(d, b.items[0]?.serviceId) + (b.items.length > 1 ? ` + ${b.items.length - 1}` : '')

function setStatus(d: Data, ctx: Ctx, b: Booking, to: BookingStatus, action: string, note?: string) {
  const from = b.status
  b.status = to
  log(d, ctx, { action, bookingId: b.id, vendorId: b.vendorId, from, to, note })
}
const getB = (d: Data, id: string) => d.bookings.find((b) => b.id === id)

export function offerNext(d: Data, ctx: Ctx, b: Booking, action = 'offered') {
  const ranked = rankVendors(d, b).map((c) => c.vendor.id)
  const next = ranked[0]
  b.employeeId = undefined
  b.acceptedAt = undefined
  b.assignedAt = undefined
  if (!next) {
    b.vendorId = undefined
    b.offerQueue = []
    setStatus(d, ctx, b, 'awaiting_vendor', 'awaiting vendor', 'No eligible vendor left in range')
    notify(d, ctx, 'admin', undefined, 'Booking awaiting vendor', `${b.id} (${b.city}) has no eligible vendor in range.`, `/admin/bookings?id=${b.id}`)
    notify(d, ctx, 'customer', b.customerId, 'We are still looking for a vendor', `No vendor is available for ${b.id} right now. You can reschedule or request a full refund.`, `/my-bookings/${b.id}`)
    return
  }
  b.offerQueue = ranked.slice(1)
  b.vendorId = next
  b.offerAt = ctx.now
  b.offered.push(next)
  setStatus(d, ctx, b, 'offered', action, `Offered to ${vendorName(d, next)}`)
  notify(d, ctx, 'vendor', next, 'New booking offer', `${bookingTitle(d, b)} · ${b.locality}, ${b.city}. Respond within ${d.settings.acceptWindow} min.`, '/vendor/orders')
}

export type Draft = {
  sectorId: string; items: BookingItem[]; city: string; locality: string; address: string; lat: number; lng: number
  date: string; slot: number; contactName: string; contactPhone: string; gst: string; notes?: string
}

export function createBooking(d: Data, ctx: Ctx, customerId: string, draft: Draft): Result {
  if (!d.settings.enabledSectors.includes(draft.sectorId)) return fail('This sector is not open for bookings yet.')
  const clash = d.bookings.find((b) => b.customerId === customerId && b.date === draft.date && b.slot === draft.slot && b.items[0]?.serviceId === draft.items[0]?.serviceId && !['cancelled', 'expired', 'invoiced', 'completed'].includes(b.status))
  if (clash) return fail(`You already have ${clash.id} for this service in the same slot. Pick another slot or open the existing booking.`)
  if (slotStart(draft.date, draft.slot) < ctx.now) return fail('That slot has already started. Choose a later slot.')
  d.bookingSeq += 1
  const id = `HV-${String(d.bookingSeq).padStart(5, '0')}`
  const b: Booking = {
    id, customerId, ...draft, status: 'unpaid', paymentStatus: 'pending', createdAt: ctx.now,
    unpaidUntil: ctx.now + 15 * minuteMs(d), price: priceItems(d.services, draft.sectorId, draft.items, d.settings.gst),
    offerQueue: [], offered: [], declined: [], expired: [], reschedules: 0, rescheduleFees: 0,
  }
  d.bookings.unshift(b)
  log(d, ctx, { action: 'booked', bookingId: id, to: 'unpaid', note: `Booking created by ${customerName(d, customerId)}` })
  return ok('Booking created', id)
}

export function payBooking(d: Data, ctx: Ctx, id: string, method: string): Result {
  const b = getB(d, id)
  if (!b) return fail('Booking not found')
  if (b.status !== 'unpaid') return fail('This booking is already confirmed.')
  if (d.settings.paymentFlow === 'A' && d.settings.paymentFailure) {
    b.paymentStatus = 'failed'
    b.unpaidUntil = ctx.now + 15 * minuteMs(d)
    log(d, ctx, { action: 'payment failed', bookingId: id, note: `${method} payment declined (simulated)` })
    return fail('Payment failed. Your booking is kept as unpaid for 15 minutes.')
  }
  b.paymentStatus = d.settings.paymentFlow === 'A' ? 'paid' : 'pay_later'
  b.paymentMethod = d.settings.paymentFlow === 'A' ? method : 'Pay vendor after service'
  b.unpaidUntil = undefined
  setStatus(d, ctx, b, 'new', 'paid', d.settings.paymentFlow === 'A' ? `Paid via ${method}` : 'Confirmed, pay after service (Option B)')
  notify(d, ctx, 'admin', undefined, 'New booking', `${b.id} · ${bookingTitle(d, b)} in ${b.city}`, `/admin/bookings?id=${b.id}`)
  offerNext(d, ctx, b)
  return ok('Payment successful', id)
}

export function acceptOffer(d: Data, ctx: Ctx, id: string, vendorId: string): Result {
  const b = getB(d, id)
  if (!b) return fail('Booking not found')
  if (d.vendors.find((v) => v.id === vendorId)?.status === 'suspended') return fail('Your account is suspended. You cannot accept offers.')
  if (b.vendorId !== vendorId || b.status !== 'offered') return fail('This offer is no longer available. It has been shifted to another provider.')
  if (ctx.now > acceptDeadline(d, b)) return fail('The accept window has expired. This offer can no longer be accepted.')
  b.acceptedAt = ctx.now
  setStatus(d, ctx, b, 'accepted', 'accepted', `${vendorName(d, vendorId)} accepted`)
  notify(d, ctx, 'customer', b.customerId, 'Vendor accepted', `${vendorName(d, vendorId)} accepted ${b.id}. A technician will be assigned shortly.`, `/my-bookings/${b.id}`)
  return ok('Offer accepted. Assign a technician before the timer runs out.')
}

export function declineOffer(d: Data, ctx: Ctx, id: string, vendorId: string, reason: string): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId || !['offered', 'accepted'].includes(b.status)) return fail('This offer is no longer available.')
  if (!reason) return fail('Please choose a reason.')
  b.declined.push({ vendorId, reason, at: ctx.now })
  const v = d.vendors.find((x) => x.id === vendorId)
  if (v) v.acceptanceRate = Math.max(30, Math.round((v.acceptanceRate - 1) * 10) / 10)
  log(d, ctx, { action: 'declined', bookingId: id, vendorId, note: reason })
  offerNext(d, ctx, b, 'reassigned')
  return ok('Offer declined. It has moved to the next ranked vendor.')
}

export function assignEmployee(d: Data, ctx: Ctx, id: string, vendorId: string, employeeId: string): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId) return fail('Booking not found for your account.')
  const reassign = ACTIVE_JOB.has(b.status) && b.status !== 'price_pending'
  if (b.status !== 'accepted' && !reassign) return fail('This booking cannot be assigned right now.')
  if (b.status === 'accepted' && ctx.now > assignDeadline(d, b)) return fail('The assignment window has expired.')
  const e = d.employees.find((x) => x.id === employeeId)
  if (!e || !e.active) return fail('That technician is not active.')
  const clash = employeeBusy(d, employeeId, b.date, b.slot, b.id)
  if (clash) return fail(`${e.name} is already on ${clash.id} in this slot.`)
  b.employeeId = employeeId
  b.assignedAt = ctx.now
  if (b.status === 'accepted') setStatus(d, ctx, b, 'assigned', 'assigned', `Technician ${e.name}`)
  else log(d, ctx, { action: 'technician changed', bookingId: id, vendorId, note: `Technician ${e.name}` })
  notify(d, ctx, 'customer', b.customerId, 'Technician assigned', `${e.name} from ${vendorName(d, vendorId)} will handle ${b.id}.`, `/my-bookings/${b.id}`)
  return ok(`${e.name} assigned.`)
}

export function expireStage(d: Data, ctx: Ctx, b: Booking, stage: 'accept' | 'assign') {
  const vendorId = b.vendorId!
  const v = d.vendors.find((x) => x.id === vendorId)
  if (v) v.acceptanceRate = Math.max(30, Math.round((v.acceptanceRate - 2) * 10) / 10)
  b.expired.push({ vendorId, stage, at: ctx.now })
  log(d, ctx, { action: 'expired', bookingId: b.id, vendorId, note: stage === 'accept' ? 'Accept window expired' : 'Assignment window expired' })
  notify(d, ctx, 'vendor', vendorId, 'Offer expired', `${b.id} expired and was shifted to another provider. Your acceptance rate dropped slightly.`, '/vendor/orders?tab=expired')
  notify(d, ctx, 'customer', b.customerId, 'Finding another vendor', `The previous vendor did not respond in time for ${b.id}. We are finding another vendor.`, `/my-bookings/${b.id}`)
  offerNext(d, ctx, b, 'reassigned')
}

export function advanceJob(d: Data, ctx: Ctx, id: string, vendorId: string, to: 'on_the_way' | 'in_progress'): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId) return fail('Booking not found.')
  if (d.vendors.find((v) => v.id === vendorId)?.status === 'suspended') return fail('Your account is suspended.')
  if (to === 'on_the_way' && b.status !== 'assigned') return fail('Assign a technician first.')
  if (to === 'in_progress' && !['assigned', 'on_the_way'].includes(b.status)) return fail('Job cannot be started from this state.')
  if (to === 'in_progress') b.startedAt = ctx.now
  setStatus(d, ctx, b, to, to === 'on_the_way' ? 'on the way' : 'started')
  notify(d, ctx, 'customer', b.customerId, to === 'on_the_way' ? 'Technician on the way' : 'Work started', `${b.id} · ${bookingTitle(d, b)}`, `/my-bookings/${b.id}`)
  return ok(to === 'on_the_way' ? 'Marked on the way.' : 'Job started.')
}

export function proposeAdjustment(d: Data, ctx: Ctx, id: string, vendorId: string, amount: number, reason: string, details: string): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId || !['on_the_way', 'in_progress', 'assigned'].includes(b.status)) return fail('Price can only be adjusted on the first visit.')
  if (!(amount > 0) || !reason.trim()) return fail('Enter the new amount and a reason.')
  if (b.adjustment && b.adjustment.status !== 'rejected') return fail('A price adjustment was already proposed for this booking.')
  b.adjustment = { original: b.price.base, amount: Math.round(amount), reason, details, status: 'pending', at: ctx.now }
  setStatus(d, ctx, b, 'price_pending', 'price adjustment proposed', `₹${b.price.base} → ₹${Math.round(amount)}: ${reason}`)
  notify(d, ctx, 'customer', b.customerId, 'Price approval needed', `${vendorName(d, vendorId)} proposed a new price for ${b.id}.`, `/my-bookings/${b.id}`)
  return ok('Adjusted price sent to the customer for approval.')
}

export function respondAdjustment(d: Data, ctx: Ctx, id: string, approve: boolean): Result {
  const b = getB(d, id)
  if (!b?.adjustment || b.adjustment.status !== 'pending') return fail('No pending adjustment.')
  const a = b.adjustment
  if (approve) {
    a.status = 'approved'
    b.price = withBase({ ...b.price, lines: [...b.price.lines, { label: 'First-visit price adjustment', qty: 1, unit: 'adjustment', rate: a.amount - a.original, amount: a.amount - a.original }] }, a.amount, d.settings.gst)
  } else a.status = 'rejected'
  setStatus(d, ctx, b, 'in_progress', approve ? 'price adjustment approved' : 'price adjustment rejected', approve ? `New base ₹${a.amount}` : 'Customer kept the original scope')
  notify(d, ctx, 'vendor', b.vendorId, approve ? 'Adjusted price approved' : 'Adjusted price rejected', approve ? `${b.id}: continue with the new scope.` : `${b.id}: customer rejected the new price. Continue with original scope or the customer may cancel.`, '/vendor/orders?tab=progress')
  return ok(approve ? 'New price approved.' : 'Adjustment rejected. Original scope kept.')
}

export function addRepairQuote(d: Data, ctx: Ctx, id: string, vendorId: string, amount: number, description: string): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId || !ACTIVE_JOB.has(b.status)) return fail('Repair quotes can be added only on an active job.')
  if (!(amount > 0) || !description.trim()) return fail('Enter an amount and description.')
  b.repair = { amount: Math.round(amount), description, status: 'pending', at: ctx.now }
  log(d, ctx, { action: 'repair quoted', bookingId: id, vendorId, note: `₹${Math.round(amount)}: ${description}` })
  notify(d, ctx, 'customer', b.customerId, 'Repair quote received', `${vendorName(d, vendorId)} quoted ₹${Math.round(amount)} for ${description}.`, `/my-bookings/${b.id}`)
  return ok('Repair quote sent to the customer.')
}

export function respondRepair(d: Data, ctx: Ctx, id: string, approve: boolean): Result {
  const b = getB(d, id)
  if (!b?.repair || b.repair.status !== 'pending') return fail('No pending repair quote.')
  b.repair.status = approve ? 'approved' : 'declined'
  if (approve) b.price = withBase({ ...b.price, lines: [...b.price.lines, { label: `Repair: ${b.repair.description}`, qty: 1, unit: 'quote', rate: b.repair.amount, amount: b.repair.amount }] }, b.price.base + b.repair.amount, d.settings.gst)
  log(d, ctx, { action: approve ? 'repair approved' : 'repair declined', bookingId: id, vendorId: b.vendorId })
  notify(d, ctx, 'vendor', b.vendorId, approve ? 'Repair approved' : 'Repair declined', `${b.id}: ${b.repair.description}`, '/vendor/orders?tab=progress')
  return ok(approve ? 'Repair approved and added to the invoice.' : 'Repair declined.')
}

export function issueInvoice(d: Data, ctx: Ctx, b: Booking) {
  d.settings.invoiceSeq += 1
  const p = commissionPct(d.settings, b)
  const commission = Math.round((b.price.base * p) / 100)
  const id = uid('inv')
  d.invoices.unshift({
    id, number: `HVAC/${fyLabel(ctx.now)}/${String(d.settings.invoiceSeq).padStart(4, '0')}`, bookingId: b.id, customerId: b.customerId, vendorId: b.vendorId!,
    issuedAt: ctx.now, lines: b.price.lines, base: b.price.base, gstPct: d.settings.gst, gst: b.price.gst, total: b.price.total,
    commissionPct: p, commission, payout: b.price.base - commission, settled: false,
  })
  b.invoiceId = id
  return id
}

export function completeJob(d: Data, ctx: Ctx, id: string, vendorId: string, checklist: string[], notes: string, photos: string[]): Result {
  const b = getB(d, id)
  if (!b || b.vendorId !== vendorId || b.status !== 'in_progress') return fail('Only jobs in progress can be completed.')
  if (b.repair?.status === 'pending') return fail('Wait for the customer to respond to the repair quote.')
  b.completedAt = ctx.now
  b.completion = { checklist, notes, photos }
  if (b.paymentStatus === 'pay_later') b.paymentStatus = 'paid'
  setStatus(d, ctx, b, 'completed', 'completed', notes || undefined)
  const v = d.vendors.find((x) => x.id === vendorId)
  if (v) {
    v.jobsCompleted += 1
    v.onTimeRate = Math.min(100, Math.round((v.onTimeRate * 0.95 + 100 * 0.05) * 10) / 10)
  }
  issueInvoice(d, ctx, b)
  setStatus(d, ctx, b, 'invoiced', 'invoiced', 'GST invoice generated, commission calculated')
  notify(d, ctx, 'customer', b.customerId, 'Job completed', `${b.id} is complete. Your GST invoice is ready, and you can rate the service.`, `/my-bookings/${b.id}`)
  notify(d, ctx, 'admin', undefined, 'Job completed', `${b.id} invoiced by ${vendorName(d, vendorId)}.`, `/admin/bookings?id=${b.id}`)
  return ok('Job completed and invoice generated.')
}

export function cancelBooking(d: Data, ctx: Ctx, id: string, reason: string, by: 'customer' | 'admin'): Result {
  const b = getB(d, id)
  if (!b) return fail('Booking not found.')
  if (['in_progress', 'completed', 'invoiced', 'cancelled'].includes(b.status) && !(by === 'admin' && b.status !== 'cancelled' && b.status !== 'invoiced') && !(b.status === 'in_progress' && b.adjustment?.status === 'rejected'))
    return fail('This booking can no longer be cancelled.')
  if (!reason) return fail('Choose a reason.')
  const r = refundPreview(d, b, ctx.now, by)
  const priceRejected = b.adjustment?.status === 'rejected'
  const refundPct = priceRejected && by === 'customer' ? Math.max(r.pct, d.settings.afterAcceptRefundPct) : r.pct
  const refund = r.amount ? Math.round((b.price.total * refundPct) / 100) : 0
  b.cancel = { reason, by, refund, refundPct, at: ctx.now }
  if (b.paymentStatus === 'paid') b.paymentStatus = refundPct >= 100 ? 'refunded' : 'partial_refund'
  else b.paymentStatus = 'none'
  const hadVendor = b.vendorId && b.status !== 'offered'
  setStatus(d, ctx, b, 'cancelled', 'cancelled', `${by === 'admin' ? 'Force-cancelled by admin' : 'Cancelled by customer'}: ${reason}`)
  if (refund) log(d, ctx, { action: 'refunded', bookingId: id, note: `₹${refund} (${refundPct}%)` })
  if (hadVendor) notify(d, ctx, 'vendor', b.vendorId, 'Booking cancelled', `${b.id} was cancelled (${reason}).`, '/vendor/history')
  if (by === 'admin') notify(d, ctx, 'customer', b.customerId, 'Booking cancelled by support', `${b.id} was cancelled. Refund ₹${refund}.`, `/my-bookings/${b.id}`)
  else notify(d, ctx, 'admin', undefined, 'Customer cancelled', `${b.id}: ${reason}. Refund ₹${refund}.`, `/admin/bookings?id=${b.id}`)
  return ok(refund ? `Cancelled. Refund of ₹${refund} initiated.` : 'Booking cancelled.')
}

export function reschedule(d: Data, ctx: Ctx, id: string, date: string, slot: number): Result {
  const b = getB(d, id)
  if (!b || !['new', 'offered', 'accepted', 'assigned', 'awaiting_vendor'].includes(b.status)) return fail('This booking can no longer be rescheduled.')
  if (slotStart(date, slot) < ctx.now) return fail('Choose a future slot.')
  const fee = rescheduleFee(d, b, ctx.now)
  const prev = `${b.date} ${SLOTS[b.slot].label}`
  b.date = date
  b.slot = slot
  b.reschedules += 1
  b.rescheduleFees += fee
  if (fee) b.price = withBase({ ...b.price, lines: [...b.price.lines, { label: 'Late reschedule fee', qty: 1, unit: 'fee', rate: fee, amount: fee }] }, b.price.base + fee, d.settings.gst)
  log(d, ctx, { action: 'rescheduled', bookingId: id, vendorId: b.vendorId, note: `${prev} → ${date} ${SLOTS[slot].label}${fee ? ` (fee ₹${fee})` : ''}` })
  const keep = b.employeeId && !employeeBusy(d, b.employeeId, date, slot, b.id)
  if (b.status === 'assigned' && keep) {
    notify(d, ctx, 'vendor', b.vendorId, 'Booking rescheduled', `${b.id} moved to ${date}, ${SLOTS[slot].label}.`, '/vendor/calendar')
  } else {
    if (b.vendorId && b.status !== 'awaiting_vendor') notify(d, ctx, 'vendor', b.vendorId, 'Booking rescheduled away', `${b.id} was rescheduled and re-matched.`, '/vendor/orders')
    b.offered = []
    offerNext(d, ctx, b, 'rematched')
  }
  return ok(fee ? `Rescheduled. A late fee of ₹${fee} was added.` : 'Rescheduled free of charge.')
}

export function adminReassign(d: Data, ctx: Ctx, id: string, vendorId: string): Result {
  const b = getB(d, id)
  if (!b || !['new', 'offered', 'accepted', 'assigned', 'awaiting_vendor', 'on_the_way'].includes(b.status)) return fail('This booking cannot be reassigned.')
  const v = d.vendors.find((x) => x.id === vendorId)
  if (!v || v.status !== 'approved') return fail('Choose an approved vendor.')
  if (b.vendorId && b.vendorId !== vendorId) notify(d, ctx, 'vendor', b.vendorId, 'Booking reassigned', `${b.id} was reassigned by the platform team.`, '/vendor/orders')
  b.vendorId = vendorId
  b.employeeId = undefined
  b.offerAt = ctx.now
  if (!b.offered.includes(vendorId)) b.offered.push(vendorId)
  setStatus(d, ctx, b, 'offered', 'reassigned (manual)', `Admin override to ${v.name}`)
  notify(d, ctx, 'vendor', vendorId, 'New booking offer (assigned by admin)', `${bookingTitle(d, b)} · ${b.locality}`, '/vendor/orders')
  return ok(`Reassigned to ${v.name}.`)
}

export function submitFeedback(d: Data, ctx: Ctx, id: string, rating: number, tags: string[], comment: string): Result {
  const b = getB(d, id)
  if (!b || !['completed', 'invoiced'].includes(b.status)) return fail('Feedback is available after completion.')
  if (b.feedbackId) return fail('You have already rated this booking.')
  if (rating < 1) return fail('Choose a star rating.')
  const fid = uid('fb')
  d.feedback.unshift({ id: fid, bookingId: id, vendorId: b.vendorId!, customerId: b.customerId, rating, tags, comment, at: ctx.now, hidden: false, flagged: false })
  b.feedbackId = fid
  recomputeRating(d, b.vendorId!)
  log(d, ctx, { action: 'feedback', bookingId: id, vendorId: b.vendorId, note: `${rating} stars` })
  notify(d, ctx, 'vendor', b.vendorId, `New ${rating}-star rating`, comment || tags.join(', ') || b.id, '/vendor/analytics')
  return ok('Thanks for the feedback. Vendor ranking updated.')
}

export function recomputeRating(d: Data, vendorId: string) {
  const v = d.vendors.find((x) => x.id === vendorId)
  const list = d.feedback.filter((f) => f.vendorId === vendorId && !f.hidden)
  if (v && list.length) {
    v.rating = Math.round((list.reduce((s, f) => s + f.rating, 0) / list.length) * 100) / 100
    v.ratingCount = list.length
  }
}

export function moderateFeedback(d: Data, ctx: Ctx, id: string, field: 'hidden' | 'flagged'): Result {
  const f = d.feedback.find((x) => x.id === id)
  if (!f) return fail('Not found')
  f[field] = !f[field]
  recomputeRating(d, f.vendorId)
  log(d, ctx, { action: `feedback ${field === 'hidden' ? (f.hidden ? 'hidden' : 'unhidden') : f.flagged ? 'flagged' : 'unflagged'}`, bookingId: f.bookingId, vendorId: f.vendorId })
  return ok('Updated')
}

export type VendorForm = {
  name: string; contactName: string; email: string; mobile: string; gst: string; aadhaar: string; address: string
  city: string; locality: string; sectors: string[]; services: string[]; radius: number; documents: Doc[]
}

export function registerVendor(d: Data, ctx: Ctx, f: VendorForm, existingId?: string): Result {
  const city = CITIES.find((c) => c.name === f.city)
  const loc = city?.localities.find((l) => l.name === f.locality) ?? city?.localities[0]
  const base = {
    name: f.name, contactName: f.contactName, email: f.email, mobile: f.mobile, gst: f.gst, aadhaarLast4: f.aadhaar.slice(-4),
    address: f.address, city: f.city, locality: loc?.name ?? '', lat: loc?.lat ?? 0, lng: loc?.lng ?? 0,
    sectors: f.sectors, services: f.services, radius: f.radius, documents: f.documents, submittedAt: ctx.now,
    status: 'pending' as const, checklist: {}, rejectionReason: undefined, infoRequest: undefined,
  }
  if (existingId) {
    const v = d.vendors.find((x) => x.id === existingId)
    if (!v) return fail('Vendor not found')
    Object.assign(v, base)
    log(d, ctx, { action: 'vendor resubmitted', vendorId: v.id })
    notify(d, ctx, 'admin', undefined, 'Vendor resubmitted', `${v.name} updated their application.`, '/admin/vendor-requests')
    return ok('Application resubmitted for review.', v.id)
  }
  const id = `v-${d.vendors.length + 1}-${Math.random().toString(36).slice(2, 5)}`
  const v: Vendor = { id, ...base, rating: 0, ratingCount: 0, acceptanceRate: 100, onTimeRate: 100, jobsCompleted: 0, active: true }
  d.vendors.push(v)
  log(d, ctx, { action: 'vendor registered', vendorId: id, to: 'pending' })
  notify(d, ctx, 'admin', undefined, 'New vendor request', `${f.name} (${f.city}) submitted a registration.`, '/admin/vendor-requests')
  return ok('Registration submitted.', id)
}

export function setChecklist(d: Data, _ctx: Ctx, vendorId: string, key: string, value: boolean): Result {
  const v = d.vendors.find((x) => x.id === vendorId)
  if (!v) return fail('Not found')
  v.checklist = { ...v.checklist, [key]: value }
  return ok()
}

export function reviewVendor(d: Data, ctx: Ctx, vendorId: string, decision: 'approve' | 'reject' | 'info', note: string, required: string[]): Result {
  const v = d.vendors.find((x) => x.id === vendorId)
  if (!v) return fail('Not found')
  if (decision === 'approve') {
    if (!required.every((k) => v.checklist[k])) return fail('Tick every verification item before approving.')
    v.status = 'approved'
    v.active = true
    v.rejectionReason = undefined
    v.infoRequest = undefined
    if (!d.employees.some((e) => e.vendorId === v.id)) d.employees.push({ id: uid('emp'), vendorId: v.id, name: v.contactName || 'Lead technician', phone: v.mobile, skill: 'Lead technician', active: true })
    log(d, ctx, { action: 'vendor approved', vendorId, from: 'pending', to: 'approved' })
    notify(d, ctx, 'vendor', vendorId, 'Application approved', 'Your vendor panel is now active. You will start receiving offers.', '/vendor')
    return ok(`${v.name} approved.`)
  }
  if (!note.trim()) return fail(decision === 'reject' ? 'A rejection reason is required.' : 'Describe the information needed.')
  if (decision === 'reject') {
    v.status = 'rejected'
    v.rejectionReason = note
    log(d, ctx, { action: 'vendor rejected', vendorId, from: 'pending', to: 'rejected', note })
    notify(d, ctx, 'vendor', vendorId, 'Application rejected', note, '/vendor')
    return ok(`${v.name} rejected.`)
  }
  v.infoRequest = note
  log(d, ctx, { action: 'more info requested', vendorId, note })
  notify(d, ctx, 'vendor', vendorId, 'More information requested', note, '/vendor')
  return ok('Request sent to vendor.')
}

export function setVendorStatus(d: Data, ctx: Ctx, vendorId: string, status: 'approved' | 'suspended'): Result {
  const v = d.vendors.find((x) => x.id === vendorId)
  if (!v) return fail('Not found')
  const from = v.status
  v.status = status
  log(d, ctx, { action: status === 'suspended' ? 'vendor suspended' : 'vendor reactivated', vendorId, from, to: status })
  notify(d, ctx, 'vendor', vendorId, status === 'suspended' ? 'Account suspended' : 'Account reactivated', status === 'suspended' ? 'Your account is read-only. Active jobs were moved to other vendors.' : 'You can receive offers again.', '/vendor')
  let moved = 0
  if (status === 'suspended') {
    for (const b of d.bookings.filter((x) => x.vendorId === vendorId && ['offered', 'accepted', 'assigned', 'on_the_way', 'in_progress', 'price_pending'].includes(x.status))) {
      log(d, ctx, { action: 'vendor suspended mid-job', bookingId: b.id, vendorId, note: 'Booking moved to the next ranked vendor' })
      notify(d, ctx, 'customer', b.customerId, 'Vendor changed', `Your vendor for ${b.id} is no longer available. We are assigning a new one.`, `/my-bookings/${b.id}`)
      offerNext(d, ctx, b, 'reassigned')
      moved++
    }
  }
  return ok(status === 'suspended' ? `${v.name} suspended${moved ? `, ${moved} live booking(s) reassigned` : ''}.` : `${v.name} reactivated.`)
}

export function updateVendorProfile(d: Data, ctx: Ctx, vendorId: string, patch: Partial<Pick<Vendor, 'sectors' | 'services' | 'radius' | 'active' | 'locality' | 'email' | 'mobile' | 'address'>>): Result {
  const v = d.vendors.find((x) => x.id === vendorId)
  if (!v) return fail('Not found')
  if (v.status === 'suspended') return fail('Suspended accounts are read-only.')
  if (patch.locality) {
    const loc = CITIES.find((c) => c.name === v.city)?.localities.find((l) => l.name === patch.locality)
    if (loc) Object.assign(v, { lat: loc.lat, lng: loc.lng })
  }
  Object.assign(v, patch)
  log(d, ctx, { action: 'vendor profile updated', vendorId, note: Object.keys(patch).join(', ') })
  return ok('Profile saved.')
}

export function upsertEmployee(d: Data, ctx: Ctx, vendorId: string, e: { id?: string; name: string; phone: string; skill: string }): Result {
  if (!e.name.trim()) return fail('Name is required.')
  if (!/^[6-9][0-9]{9}$/.test(e.phone)) return fail('Enter a valid 10-digit mobile number.')
  if (e.id) {
    const x = d.employees.find((y) => y.id === e.id && y.vendorId === vendorId)
    if (!x) return fail('Not found')
    Object.assign(x, { name: e.name, phone: e.phone, skill: e.skill })
    return ok('Technician updated.')
  }
  d.employees.push({ id: uid('emp'), vendorId, name: e.name, phone: e.phone, skill: e.skill, active: true })
  log(d, ctx, { action: 'employee added', vendorId, note: e.name })
  return ok('Technician added.')
}

export function toggleEmployee(d: Data, ctx: Ctx, vendorId: string, empId: string): Result {
  const e = d.employees.find((y) => y.id === empId && y.vendorId === vendorId)
  if (!e) return fail('Not found')
  e.active = !e.active
  let affected = 0
  if (!e.active) {
    for (const b of d.bookings.filter((x) => x.employeeId === empId && ['assigned', 'on_the_way'].includes(x.status))) {
      b.employeeId = undefined
      b.acceptedAt = ctx.now
      setStatus(d, ctx, b, 'accepted', 'technician unassigned', `${e.name} was deactivated; reassign within ${d.settings.assignmentWindow} min`)
      notify(d, ctx, 'vendor', vendorId, 'Reassign technician', `${e.name} was deactivated while assigned to ${b.id}. Assign someone else.`, '/vendor/orders?tab=accepted')
      affected++
    }
  }
  log(d, ctx, { action: e.active ? 'employee reactivated' : 'employee deactivated', vendorId, note: e.name })
  return ok(e.active ? `${e.name} reactivated.` : `${e.name} deactivated${affected ? `. ${affected} job(s) need a new technician.` : '.'}`)
}

export function upsertService(d: Data, ctx: Ctx, s: Service): Result {
  if (!s.name.trim() || !s.unit.trim() || !(s.price > 0) || !s.sectors.length) return fail('Name, unit, price and at least one sector are required.')
  const existing = d.services.find((x) => x.id === s.id)
  if (existing) Object.assign(existing, s)
  else d.services.push(s)
  log(d, ctx, { action: existing ? 'service updated' : 'service added', note: `${s.name} · from ₹${s.price} ${s.unit}` })
  return ok(existing ? 'Service updated.' : 'Service added.')
}

export function updateSettings(d: Data, ctx: Ctx, patch: Partial<Settings>, note = 'Settings updated'): Result {
  Object.assign(d.settings, patch)
  log(d, ctx, { action: 'settings changed', note: `${note}: ${Object.keys(patch).join(', ')}` })
  return ok('Settings saved and applied.')
}

export function settleCommission(d: Data, ctx: Ctx, vendorId: string): Result {
  const list = d.invoices.filter((i) => i.vendorId === vendorId && !i.settled)
  if (!list.length) return fail('Nothing to settle.')
  list.forEach((i) => (i.settled = true))
  log(d, ctx, { action: 'commission settled', vendorId, note: `${list.length} invoice(s)` })
  return ok(`${list.length} invoice(s) marked as settled.`)
}

export function generateBookings(d: Data, ctx: Ctx, n: number): Result {
  let made = 0
  for (let i = 0; i < n; i++) {
    const c = d.customers[Math.floor(Math.random() * d.customers.length)]
    const sectorId = d.settings.enabledSectors.includes(c.sectorId) ? c.sectorId : d.settings.enabledSectors[0]
    const opts = d.services.filter((s) => s.active && !s.isBundle && s.sectors.includes(sectorId))
    const s = opts[Math.floor(Math.random() * opts.length)]
    if (!s) continue
    const city = CITIES.find((x) => x.name === c.city) ?? CITIES[0]
    const loc = city.localities[Math.floor(Math.random() * city.localities.length)]
    const date = addDays(dateKey(ctx.now), 1 + Math.floor(Math.random() * 6))
    const qty = s.unit === 'per TR' ? 100 + Math.floor(Math.random() * 300) : s.unit === 'per sq ft' ? 500 + Math.floor(Math.random() * 3000) : 1 + Math.floor(Math.random() * 12)
    const r = createBooking(d, ctx, c.id, {
      sectorId, items: [{ serviceId: s.id, qty, equipment: s.equipment[0], size: s.sizes?.[1] }], city: city.name, locality: loc.name,
      address: c.address, lat: loc.lat, lng: loc.lng, date, slot: Math.floor(Math.random() * 3), contactName: c.contactName, contactPhone: c.phone, gst: c.gst,
    })
    if (r.ok && r.id) {
      const b = getB(d, r.id)!
      b.paymentStatus = d.settings.paymentFlow === 'A' ? 'paid' : 'pay_later'
      b.paymentMethod = 'UPI'
      b.unpaidUntil = undefined
      setStatus(d, ctx, b, 'new', 'paid', 'Generated demo booking')
      offerNext(d, ctx, b)
      made++
    }
  }
  return ok(`${made} random bookings created and matched.`)
}

export function tick(d: Data, ctx: Ctx) {
  let changed = false
  for (const b of d.bookings) {
    if (b.status === 'new') { offerNext(d, ctx, b); changed = true }
    else if (b.status === 'offered' && b.vendorId && ctx.now > acceptDeadline(d, b)) { expireStage(d, ctx, b, 'accept'); changed = true }
    else if (b.status === 'accepted' && b.vendorId && ctx.now > assignDeadline(d, b)) { expireStage(d, ctx, b, 'assign'); changed = true }
    else if (b.status === 'unpaid' && b.unpaidUntil && ctx.now > b.unpaidUntil) {
      setStatus(d, ctx, b, 'expired', 'expired', 'Unpaid for 15 minutes, booking released')
      notify(d, ctx, 'customer', b.customerId, 'Unpaid booking released', `${b.id} was not paid within 15 minutes.`, `/my-bookings/${b.id}`)
      changed = true
    }
  }
  return changed
}

export function markRead(d: Data, ids: string[]) {
  for (const n of d.notifications) if (ids.includes(n.id)) n.read = true
  return ok()
}
