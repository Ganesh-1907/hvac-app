/** Shapes the backend sends. Money is in paise. Times are ISO strings. */
export type Role = 'customer' | 'vendor' | 'admin'
export type Me = { userId: string; email: string; role: Role; name: string; customerId?: string; vendorId?: string; tours: Record<string, string> }
export type Sector = { id: string; name: string; short: string; icon: string; factor: number; enabled: boolean; description: string; exclusion: string | null }
export type Service = { id: string; name: string; unit: string; price: number; active: boolean; equipment: string[]; sizes: Record<string, number> | null; qtyLabel: string; isBundle: boolean; sectorIds: string[] }
export type City = { id: string; name: string; state: string; stateCode: string; active: boolean; localities: { id: string; name: string; lat: number; lng: number }[] }
export type PublicSettings = { paymentFlow: 'A' | 'B'; gstPct: number; ratesConfirmed: boolean; freeRescheduleHours: number; freeCancelHours: number; rescheduleFee: number; afterAcceptRefundPct: number; lateCancelRefundPct: number; defaultRadiusKm: number; acceptWindowMin: number; assignmentWindowMin: number }
export type Settings = PublicSettings & { commissionMode: 'global' | 'service' | 'vendor'; commissionRate: number; serviceRates: Record<string, number>; vendorRates: Record<string, number>; commissionOnRepairs: boolean; unpaidHoldMin: number }

export type BookingStatus = 'unpaid' | 'new' | 'offered' | 'accepted' | 'assigned' | 'on_the_way' | 'in_progress' | 'price_pending' | 'completed' | 'invoiced' | 'cancelled' | 'expired' | 'awaiting_vendor'
export type BookingItem = { serviceId: string; qty: number; equipment: string; size?: string; bundle?: { serviceId: string; count: number }[] }
export type PriceLine = { kind: 'item' | 'adjustment' | 'repair' | 'fee'; label: string; qty: number; unit: string; rate: number; amount: number }
export type Price = { lines: PriceLine[]; base: number; gst: number; total: number }
export type BookingRow = {
  number: string; title: string; status: BookingStatus; sector: string; sectorId: string; city: string; locality: string; date: string; slot: number
  companyName: string | null; base: number; gst: number; gstPct: number; total: number; paymentFlow: 'A' | 'B'; createdAt: string; completedAt: string | null
  technician: { id: string; name: string } | null; invoiceNumber: string | null; rating: number | null
}
export type BookingExtras = {
  items: BookingItem[]; lines: PriceLine[]; address: string | null; notes: string; reschedules: number; startedAt: string | null; amountDue: number
  completion: { checklist: string[]; notes: string } | null; cancel: { reason: string; by: string; refund: number; refundPct: number } | null
  adjustment: { id: string; originalBase: number; newBase: number; reason: string; details: string; status: 'pending' | 'approved' | 'rejected' | 'withdrawn' } | null
  repairs: { id: string; amount: number; description: string; status: 'pending' | 'approved' | 'declined' | 'withdrawn' }[]
  photos: { id: string; url: string }[]
}
export type LogEntry = { at: string; action: string; from?: string | null; to?: string | null; actor?: string; note?: string }
export type Refund = { id?: string; amount: number; reason: string; status: 'pending' | 'processed' | 'failed'; createdAt: string; lastError?: string | null }
export type CustomerBookingRow = BookingRow & { vendorName: string | null; paymentStatus: string }
export type CustomerBooking = BookingRow & BookingExtras & { paymentStatus: string; unpaidUntil: string | null; contactName: string; contactPhone: string; gstin: string; vendor: { name: string; rating: number; mobile: string } | null; timeline: LogEntry[]; refunds: Refund[] }
export type VendorOrder = BookingRow & { acceptBy: string | null; assignBy: string | null; commissionPct: number | null; commission: number | null; contact: { name: string; phone: string; address: string } | null }
export type VendorOrderDetail = VendorOrder & BookingExtras & { distanceKm: number | null }
export type AdminBookingRow = BookingRow & { vendorName: string | null; paymentStatus: string; needsAttention: string | null }
export type AdminBooking = BookingRow & BookingExtras & {
  paymentStatus: string; contactName: string; contactPhone: string; gstin: string; vendor: { id: string; name: string; mobile: string } | null; technician: { name: string; phone: string } | null
  acceptBy: string | null; assignBy: string | null; needsAttention: string | null; commissionPct: number | null; commission: number | null; activity: LogEntry[]
  payments: { id: string; amount: number; status: string; provider: string; method: string; gatewayPaymentId: string | null; createdAt: string }[]; refunds: Refund[]
  offers: { vendor: string; status: string; reason: string; distanceKm: number; offeredAt: string }[]
}
export type Candidate = { vendorId: string; name: string; distance: number; rating: number; acceptanceRate: number; jobsCompleted: number; free: number; reasons: string[]; eligible: boolean }

export type VendorStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'suspended'
export type Employee = { id: string; name: string; phone: string; skill: string; active: boolean }
export type Vendor = {
  id: string; name: string; contactName: string; email: string; mobile: string; gstin: string; aadhaarLast4: string; address: string; cityId: string | null; localityId: string | null; city: string; locality: string
  radiusKm: number; status: VendorStatus; active: boolean; rejectionReason: string | null; infoRequest: string | null; checklist: Record<string, boolean>; submittedAt: string | null
  rating: number; ratingCount: number; acceptanceRate: number; jobsCompleted: number; sectorIds: string[]; serviceIds: string[]
  documents: { id: string; kind: 'gst' | 'aadhaar' | 'other'; filename: string; size: number; createdAt: string }[]; employees: Employee[]
}
export type VendorRow = Pick<Vendor, 'id' | 'name' | 'contactName' | 'mobile' | 'status' | 'active' | 'city' | 'rating' | 'ratingCount' | 'acceptanceRate' | 'jobsCompleted' | 'submittedAt' | 'infoRequest'>
export type SeriesPoint = { period: string; bookings: number; bookedValue: number; completed: number; actual: number; revenue: number; commission: number }
export type CommissionRow = { vendorId: string; vendor: string; city: string | null; jobs: number; billed: number; commission: number; owedToVendor: number; owedToUs: number }
export type FeedbackRow = { id: string; booking: string; title: string; vendorId: string; vendor: string; customer: string; rating: number; tags: string[]; comment: string; createdAt: string; hidden?: boolean; flagged?: boolean }
