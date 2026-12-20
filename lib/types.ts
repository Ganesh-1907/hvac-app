export type Role = 'customer' | 'vendor' | 'admin'

export type Sector = { id: string; name: string; short: string; icon: string; description: string; exclusion?: string }
export type Service = {
  id: string; name: string; unit: string; price: number; sectors: string[]; active: boolean
  equipment: string[]; sizes?: string[]; qtyLabel: string; isBundle?: boolean
}
export type Locality = { name: string; lat: number; lng: number }
export type City = { name: string; lat: number; lng: number; localities: Locality[] }

export type VendorStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type Doc = { name: string; size: number; kind: string }
export type Vendor = {
  id: string; name: string; email: string; mobile: string; gst: string; aadhaarLast4: string
  address: string; city: string; locality: string; lat: number; lng: number
  sectors: string[]; services: string[]; radius: number
  rating: number; ratingCount: number; acceptanceRate: number; onTimeRate: number; jobsCompleted: number
  active: boolean; status: VendorStatus; rejectionReason?: string; infoRequest?: string
  documents: Doc[]; submittedAt: number; checklist: Record<string, boolean>; contactName: string
}
export type Employee = { id: string; vendorId: string; name: string; phone: string; skill: string; active: boolean }
export type Customer = { id: string; name: string; sectorId: string; city: string; locality: string; contactName: string; phone: string; gst: string; address: string }

export type BookingStatus =
  | 'unpaid' | 'new' | 'offered' | 'accepted' | 'assigned' | 'on_the_way' | 'in_progress'
  | 'price_pending' | 'completed' | 'invoiced' | 'cancelled' | 'expired' | 'awaiting_vendor'

export type BookingItem = { serviceId: string; qty: number; equipment: string; size?: string; bundle?: { serviceId: string; count: number }[] }
export type PriceLine = { label: string; qty: number; unit: string; rate: number; amount: number }
export type Price = { lines: PriceLine[]; base: number; gst: number; total: number }
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'pay_later' | 'refunded' | 'partial_refund' | 'none'

export type Booking = {
  id: string; customerId: string; sectorId: string; items: BookingItem[]
  city: string; locality: string; address: string; lat: number; lng: number
  date: string; slot: number; contactName: string; contactPhone: string; gst: string; notes?: string
  status: BookingStatus; paymentStatus: PaymentStatus; paymentMethod?: string; createdAt: number; unpaidUntil?: number
  price: Price
  vendorId?: string; employeeId?: string; offerQueue: string[]; offered: string[]
  offerAt?: number; acceptedAt?: number; assignedAt?: number; startedAt?: number; completedAt?: number
  declined: { vendorId: string; reason: string; at: number }[]
  expired: { vendorId: string; stage: 'accept' | 'assign'; at: number }[]
  adjustment?: { original: number; amount: number; reason: string; details: string; status: 'pending' | 'approved' | 'rejected'; at: number }
  repair?: { amount: number; description: string; status: 'pending' | 'approved' | 'declined'; at: number }
  completion?: { checklist: string[]; notes: string; photos: string[] }
  cancel?: { reason: string; by: string; refund: number; refundPct: number; at: number }
  reschedules: number; rescheduleFees: number
  invoiceId?: string; feedbackId?: string
}

export type LogEntry = { id: string; at: number; actor: string; action: string; bookingId?: string; vendorId?: string; from?: string; to?: string; note?: string }
export type Notification = { id: string; at: number; role: Role; targetId?: string; title: string; body: string; read: boolean; href?: string }
export type Invoice = {
  id: string; number: string; bookingId: string; customerId: string; vendorId: string; issuedAt: number
  lines: PriceLine[]; base: number; gstPct: number; gst: number; total: number; commissionPct: number; commission: number; payout: number
  settled: boolean
}
export type Feedback = { id: string; bookingId: string; vendorId: string; customerId: string; rating: number; tags: string[]; comment: string; at: number; hidden: boolean; flagged: boolean }

export type Settings = {
  commissionMode: 'global' | 'service' | 'vendor'; commissionRate: number
  serviceRates: Record<string, number>; vendorRates: Record<string, number>
  assignmentWindow: number; acceptWindow: number; radius: number; gst: number
  paymentFlow: 'A' | 'B'; freeRescheduleHours: number; rescheduleFee: number
  freeCancelHours: number; lateCancelRefundPct: number; afterAcceptRefundPct: number
  enabledSectors: string[]; fastForward: boolean; paymentFailure: boolean; invoiceSeq: number
}

export type Data = {
  version: number; seededAt: number
  sectors: typeof import('./config').SECTORS; services: Service[]; cities: City[]
  vendors: Vendor[]; employees: Employee[]; customers: Customer[]; bookings: Booking[]
  log: LogEntry[]; notifications: Notification[]; invoices: Invoice[]; feedback: Feedback[]
  settings: Settings; bookingSeq: number
}

export type Session = { role: Role | null; customerId?: string; vendorId?: string }
export type Ctx = { now: number; actor: string }
export type Result = { ok: boolean; message?: string; id?: string }
