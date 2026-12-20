import type { Booking, Data, Vendor } from './types'
import { haversine } from './utils'

export const ACTIVE_JOB = new Set(['assigned', 'on_the_way', 'in_progress', 'price_pending'])
export const LIVE = new Set(['new', 'offered', 'accepted', 'assigned', 'on_the_way', 'in_progress', 'price_pending', 'awaiting_vendor', 'unpaid'])

export const minuteMs = (data: Data) => (data.settings.fastForward ? 6000 : 60000)
export const acceptDeadline = (data: Data, b: Booking) => (b.offerAt ?? 0) + data.settings.acceptWindow * minuteMs(data)
export const assignDeadline = (data: Data, b: Booking) => (b.acceptedAt ?? 0) + data.settings.assignmentWindow * minuteMs(data)

export function employeeBusy(data: Data, employeeId: string, date: string, slot: number, excludeBookingId?: string) {
  return data.bookings.find((b) => b.id !== excludeBookingId && b.employeeId === employeeId && b.date === date && b.slot === slot && ACTIVE_JOB.has(b.status))
}

export function freeEmployees(data: Data, vendorId: string, date: string, slot: number, excludeBookingId?: string) {
  return data.employees.filter((e) => e.vendorId === vendorId && e.active && !employeeBusy(data, e.id, date, slot, excludeBookingId))
}

export function vendorCovers(v: Vendor, b: Pick<Booking, 'sectorId' | 'items'>) {
  return v.sectors.includes(b.sectorId) && b.items.every((i) => v.services.includes(i.serviceId))
}

export type Candidate = { vendor: Vendor; distance: number; free: number; reasons: string[]; eligible: boolean }

export function evaluateVendors(data: Data, b: Pick<Booking, 'sectorId' | 'items' | 'lat' | 'lng' | 'date' | 'slot' | 'offered'> & { id?: string }): Candidate[] {
  return data.vendors.map((vendor) => {
    const distance = haversine(vendor, b)
    const free = freeEmployees(data, vendor.id, b.date, b.slot, b.id).length
    const reasons: string[] = []
    if (vendor.status !== 'approved') reasons.push(`Status ${vendor.status}`)
    if (!vendor.active) reasons.push('Inactive')
    if (!vendorCovers(vendor, b)) reasons.push('Sector / service not covered')
    if (distance > vendor.radius) reasons.push(`Outside ${vendor.radius} km radius`)
    if (b.offered.includes(vendor.id)) reasons.push('Already offered')
    if (free === 0) reasons.push('No free technician in slot')
    return { vendor, distance, free, reasons, eligible: reasons.length === 0 }
  })
}

export const rankCompare = (a: { vendor: Vendor; distance: number }, b: { vendor: Vendor; distance: number }) =>
  Math.round(a.distance) - Math.round(b.distance) ||
  b.vendor.rating - a.vendor.rating ||
  b.vendor.acceptanceRate - a.vendor.acceptanceRate ||
  b.vendor.jobsCompleted - a.vendor.jobsCompleted

export function rankVendors(data: Data, b: Parameters<typeof evaluateVendors>[1]) {
  return evaluateVendors(data, b).filter((c) => c.eligible).sort(rankCompare)
}

export function slotAvailability(data: Data, b: Parameters<typeof evaluateVendors>[1]) {
  return rankVendors(data, b).length
}

export function rankScore(c: { vendor: Vendor; distance: number }) {
  const distanceScore = Math.max(0, 40 - c.distance * 1.2)
  const ratingScore = (c.vendor.rating / 5) * 30
  const acceptScore = (c.vendor.acceptanceRate / 100) * 20
  const jobsScore = Math.min(10, c.vendor.jobsCompleted / 15)
  return { distanceScore, ratingScore, acceptScore, jobsScore, total: distanceScore + ratingScore + acceptScore + jobsScore }
}
