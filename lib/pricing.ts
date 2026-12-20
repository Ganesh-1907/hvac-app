import { SECTOR_FACTOR, SIZE_FACTOR } from './config'
import type { Booking, BookingItem, Data, Price, PriceLine, Service, Settings } from './types'
import { slotStart } from './utils'

export const rateFor = (service: Service, sectorId: string) => Math.round(service.price * (SECTOR_FACTOR[sectorId] ?? 1))

export function priceItems(services: Service[], sectorId: string, items: BookingItem[], gstPct: number): Price {
  const lines: PriceLine[] = []
  for (const item of items) {
    const service = services.find((s) => s.id === item.serviceId)
    if (!service) continue
    if (service.isBundle && item.bundle?.length) {
      const rate = rateFor(service, sectorId)
      for (const b of item.bundle) {
        const inner = services.find((s) => s.id === b.serviceId)
        if (!inner || b.count <= 0) continue
        lines.push({ label: `AMC · ${inner.name}`, qty: b.count, unit: 'per equipment', rate, amount: rate * b.count })
      }
      continue
    }
    const factor = item.size ? SIZE_FACTOR[item.size] ?? 1 : 1
    const rate = Math.round(rateFor(service, sectorId) * factor)
    lines.push({ label: `${service.name}${item.size ? ` (${item.size})` : ''}`, qty: item.qty, unit: service.unit, rate, amount: rate * item.qty })
  }
  const base = lines.reduce((s, l) => s + l.amount, 0)
  const gst = Math.round((base * gstPct) / 100)
  return { lines, base, gst, total: base + gst }
}

export function withBase(price: Price, base: number, gstPct: number): Price {
  const gst = Math.round((base * gstPct) / 100)
  return { ...price, base, gst, total: base + gst }
}

export function commissionPct(settings: Settings, booking: Pick<Booking, 'items' | 'vendorId'>) {
  if (settings.commissionMode === 'vendor' && booking.vendorId) return settings.vendorRates[booking.vendorId] ?? settings.commissionRate
  if (settings.commissionMode === 'service') return settings.serviceRates[booking.items[0]?.serviceId] ?? settings.commissionRate
  return settings.commissionRate
}

export function finance(data: Data, booking: Booking) {
  const inv = booking.invoiceId ? data.invoices.find((i) => i.id === booking.invoiceId) : undefined
  if (inv) return { base: inv.base, gst: inv.gst, total: inv.total, pct: inv.commissionPct, commission: inv.commission, payout: inv.payout }
  const p = commissionPct(data.settings, booking)
  const base = booking.price.base
  const commission = Math.round((base * p) / 100)
  const gst = Math.round((base * data.settings.gst) / 100)
  return { base, gst, total: base + gst, pct: p, commission, payout: base - commission }
}

export const PAID_STATES = new Set(['paid', 'pay_later'])

export function refundPreview(data: Data, booking: Booking, now: number, by: 'customer' | 'admin' = 'customer') {
  const s = data.settings
  const paid = booking.paymentStatus === 'paid' ? booking.price.total : 0
  if (!paid) return { pct: 100, amount: 0, rule: booking.paymentStatus === 'pay_later' ? 'Pay-later booking, nothing has been charged.' : 'No payment captured yet.' }
  if (by === 'admin') return { pct: 100, amount: paid, rule: 'Admin force-cancel: full refund.' }
  if (booking.status === 'awaiting_vendor') return { pct: 100, amount: paid, rule: 'No vendor available: full refund.' }
  const hours = (slotStart(booking.date, booking.slot) - now) / 3600000
  if (['accepted', 'assigned', 'on_the_way'].includes(booking.status)) {
    const p = hours >= s.freeCancelHours ? s.afterAcceptRefundPct : Math.min(s.afterAcceptRefundPct, s.lateCancelRefundPct)
    return { pct: p, amount: Math.round((paid * p) / 100), rule: `Vendor already accepted: ${p}% refund.` }
  }
  if (hours >= s.freeCancelHours) return { pct: 100, amount: paid, rule: `More than ${s.freeCancelHours}h before the slot: full refund.` }
  return { pct: s.lateCancelRefundPct, amount: Math.round((paid * s.lateCancelRefundPct) / 100), rule: `Less than ${s.freeCancelHours}h before the slot: ${s.lateCancelRefundPct}% refund.` }
}

export function rescheduleFee(data: Data, booking: Booking, now: number) {
  const hours = (slotStart(booking.date, booking.slot) - now) / 3600000
  return hours >= data.settings.freeRescheduleHours ? 0 : data.settings.rescheduleFee
}
