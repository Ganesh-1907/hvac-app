import { CITIES, COMPLETION_CHECKLIST, FEEDBACK_TAGS, SECTORS, SERVICES, VERIFY_CHECKLIST } from './config'
import { priceItems, commissionPct } from './pricing'
import type { Booking, BookingStatus, Customer, Data, Employee, Feedback, Invoice, LogEntry, Settings, Vendor, VendorStatus } from './types'
import { addDays, dateKey, fyLabel, slotStart } from './utils'

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const VENDOR_NAMES = [
  'BluePeak Climate Systems', 'AeroTherm Services', 'Ventra Facility Care', 'CoolGrid Engineering', 'Airwell Technical Co.', 'PrimeTemp Solutions',
  'Nexa HVAC Partners', 'EverCool Mechanical', 'Polar Line Services', 'Deccan Air Care', 'ThermoServ India', 'Crestline Cooling', 'Arctic Edge Facility',
  'Zenith Airflow', 'Sterling Climate Co.', 'MetroChill Engineers', 'Kaveri Cooling Works', 'Riverside HVAC', 'Garden City Aircon', 'Silicon Air Services',
  'Namma Cooling Co.', 'Marina Thermal', 'Coromandel Climate', 'Chennai Chillers', 'Kovai Air Systems', 'Western Ghats HVAC', 'Manchester Cooling Coimbatore',
  'Harbour Air Mumbai', 'Gateway Climate Care', 'Konkan Cooling Services',
]
const PEOPLE = ['Ravi Kumar', 'Suresh Reddy', 'Anil Sharma', 'Prakash Rao', 'Imran Khan', 'Venkatesh M', 'Rahul Nair', 'Arjun Das', 'Manoj Patil', 'Kiran Babu', 'Sandeep Singh', 'Deepak Iyer', 'Faisal Ahmed', 'Naveen G', 'Ramesh Pillai', 'Ajay Verma', 'Harish K', 'Mohan Raj']
const SKILLS = ['Chiller specialist', 'AHU & duct technician', 'VRF technician', 'Refrigeration technician', 'Cooling tower crew lead', 'General HVAC technician']

const CUSTOMERS: Omit<Customer, 'id'>[] = [
  { name: 'Westline Manufacturing', sectorId: 'industrial', city: 'Hyderabad', locality: 'Patancheru', contactName: 'Srinivas Rao', phone: '9848012345', gst: '36AABCW1234F1Z5', address: 'Plot 14, IDA Phase 2' },
  { name: 'Summit Tech Park', sectorId: 'offices', city: 'Hyderabad', locality: 'HITEC City', contactName: 'Meera Joshi', phone: '9849023456', gst: '36AACCS5678G1Z2', address: 'Tower B, Cyber Towers Road' },
  { name: 'Orchid Grand Hotel', sectorId: 'hotels', city: 'Hyderabad', locality: 'Banjara Hills', contactName: 'Vikram Malhotra', phone: '9866034567', gst: '36AADCO9012H1Z8', address: 'Road No. 2, Banjara Hills' },
  { name: 'Aster Hospitals', sectorId: 'hospitals', city: 'Hyderabad', locality: 'Madhapur', contactName: 'Dr. Lakshmi Prasad', phone: '9870045678', gst: '36AAECA3456J1Z4', address: 'Ayyappa Society Main Road' },
  { name: 'MetroSquare Retail', sectorId: 'retail', city: 'Hyderabad', locality: 'Kondapur', contactName: 'Nikhil Agarwal', phone: '9885056789', gst: '36AAFCM7890K1Z1', address: 'Botanical Garden Road' },
  { name: 'FreshCo Cold Chain', sectorId: 'cold', city: 'Hyderabad', locality: 'Secunderabad', contactName: 'Pooja Shetty', phone: '9900067890', gst: '36AAGCF2345L1Z7', address: 'Bowenpally Logistics Park' },
  { name: 'Vertex Components', sectorId: 'industrial', city: 'Bangalore', locality: 'Peenya', contactName: 'Ganesh Hegde', phone: '9845078901', gst: '29AAHCV6789M1Z3', address: 'Peenya Industrial Area, 3rd Phase' },
  { name: 'Nexus Data Campus', sectorId: 'datacentres', city: 'Bangalore', locality: 'Whitefield', contactName: 'Aditi Rao', phone: '9886089012', gst: '29AAJCN1234N1Z9', address: 'EPIP Zone, Whitefield' },
  { name: 'Crescent Medical Centre', sectorId: 'hospitals', city: 'Chennai', locality: 'Guindy', contactName: 'Dr. Karthik S', phone: '9840090123', gst: '33AAKCC5678P1Z6', address: 'Mount Road, Guindy' },
  { name: 'Axiom Pharma', sectorId: 'pharma', city: 'Chennai', locality: 'Sriperumbudur', contactName: 'Revathi Krishnan', phone: '9841001234', gst: '33AALCA9012Q1Z2', address: 'SIPCOT Industrial Park' },
  { name: 'Cedar Hospitality', sectorId: 'hotels', city: 'Coimbatore', locality: 'RS Puram', contactName: 'Arun Prakash', phone: '9842012345', gst: '33AAMCC3456R1Z8', address: 'DB Road, RS Puram' },
  { name: 'Harbor Foods', sectorId: 'cold', city: 'Mumbai', locality: 'Bhiwandi', contactName: 'Sameer Kulkarni', phone: '9820023456', gst: '27AANCH7890S1Z5', address: 'Warehouse 7, Bhiwandi Logistics Hub' },
]

export const DEFAULT_SETTINGS: Settings = {
  commissionMode: 'global', commissionRate: 12,
  serviceRates: Object.fromEntries(SERVICES.map((s, i) => [s.id, 10 + (i % 5)])), vendorRates: {},
  assignmentWindow: 10, acceptWindow: 5, radius: 30, gst: 18, paymentFlow: 'A',
  freeRescheduleHours: 24, rescheduleFee: 500, freeCancelHours: 24, lateCancelRefundPct: 50, afterAcceptRefundPct: 80,
  enabledSectors: ['industrial', 'offices', 'retail', 'hotels', 'cold', 'hospitals'], fastForward: false, paymentFailure: false, invoiceSeq: 0,
}

export function createSeed(now = Date.now()): Data {
  const r = rng(42)
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
  const cityPlan = [...Array(18).fill('Hyderabad'), 'Bangalore', 'Bangalore', 'Bangalore', 'Chennai', 'Chennai', 'Chennai', 'Coimbatore', 'Coimbatore', 'Coimbatore', 'Mumbai', 'Mumbai', 'Mumbai']
  const statusPlan: Record<number, [VendorStatus, boolean]> = { 13: ['approved', false], 14: ['suspended', true], 15: ['pending', true], 16: ['pending', true], 17: ['rejected', true], 20: ['pending', true], 23: ['rejected', true], 26: ['pending', true], 29: ['approved', false] }
  const rejectionReasons = ['GST certificate name does not match the business name provided.', 'Aadhaar document was unreadable. Please upload a clear copy.']
  let rej = 0

  const vendors: Vendor[] = VENDOR_NAMES.map((name, i) => {
    const city = CITIES.find((c) => c.name === cityPlan[i])!
    const loc = city.localities[i % city.localities.length]
    const [status, active] = statusPlan[i] ?? ['approved', true]
    const sectorCount = 4 + Math.floor(r() * 4)
    const sectorIds = SECTORS.map((s) => s.id).sort(() => r() - 0.5).slice(0, sectorCount)
    if (i < 6 && !sectorIds.includes('industrial')) sectorIds.push('industrial')
    const services = SERVICES.filter((s) => s.sectors.some((x) => sectorIds.includes(x)) && (r() > 0.12 || s.id === 'chiller' || s.id === 'amc')).map((s) => s.id)
    const stateCode = { Hyderabad: '36', Bangalore: '29', Chennai: '33', Coimbatore: '33', Mumbai: '27' }[city.name]
    return {
      id: `v-${i + 1}`, name, email: `ops@${name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14)}.in`, mobile: `9${String(700000000 + i * 1234567).slice(0, 9)}`,
      gst: `${stateCode}AAB${String.fromCharCode(65 + (i % 26))}V${String(1000 + i * 37).slice(0, 4)}${String.fromCharCode(65 + ((i * 3) % 26))}1Z${i % 10}`,
      aadhaarLast4: String(1000 + ((i * 739) % 9000)), address: `${10 + i}, ${loc.name} Main Road`, city: city.name, locality: loc.name,
      lat: loc.lat + (r() - 0.5) * 0.02, lng: loc.lng + (r() - 0.5) * 0.02, sectors: sectorIds, services, radius: 18 + Math.floor(r() * 4) * 6,
      rating: Math.round((3.6 + r() * 1.3) * 100) / 100, ratingCount: 0, acceptanceRate: Math.round(72 + r() * 26), onTimeRate: Math.round(80 + r() * 19),
      jobsCompleted: 20 + Math.floor(r() * 160), active, status, rejectionReason: status === 'rejected' ? rejectionReasons[rej++] : undefined,
      documents: [{ name: 'GST_certificate.pdf', size: 182000 + i * 1000, kind: 'GST certificate' }, { name: 'Aadhaar_masked.pdf', size: 96000, kind: 'Aadhaar' }, { name: 'Trade_licence.pdf', size: 140000, kind: 'Trade licence' }],
      submittedAt: now - (status === 'pending' ? (i % 4 + 1) * 6 * 3600000 : (120 + i * 5) * 86400000), contactName: PEOPLE[i % PEOPLE.length],
      checklist: status === 'pending' ? {} : Object.fromEntries(VERIFY_CHECKLIST.map((k) => [k, true])),
    }
  })
  vendors[0].sectors = ['industrial', 'offices', 'retail', 'hotels', 'hospitals', 'pharma']
  vendors[0].services = SERVICES.filter((s) => s.sectors.some((x) => vendors[0].sectors.includes(x))).map((s) => s.id)
  vendors[0].radius = 36

  const employees: Employee[] = []
  vendors.forEach((v, i) => {
    const n = 2 + ((i * 7) % 5)
    for (let k = 0; k < n; k++) employees.push({ id: `e-${i + 1}-${k + 1}`, vendorId: v.id, name: PEOPLE[(i * 3 + k * 5) % PEOPLE.length], phone: `9${String(800000000 + i * 1000 + k * 37).slice(0, 9)}`, skill: SKILLS[(i + k) % SKILLS.length], active: true })
  })

  const customers: Customer[] = CUSTOMERS.map((c, i) => ({ ...c, id: `c-${i + 1}` }))
  const settings: Settings = { ...DEFAULT_SETTINGS, serviceRates: { ...DEFAULT_SETTINGS.serviceRates } }
  const bookings: Booking[] = []
  const invoices: Invoice[] = []
  const feedback: Feedback[] = []
  const log: LogEntry[] = []
  let seq = 0
  const L = (at: number, actor: string, action: string, bookingId?: string, vendorId?: string, from?: string, to?: string, note?: string) =>
    log.push({ id: `log-${log.length + 1}`, at, actor, action, bookingId, vendorId, from, to, note })
  const approved = vendors.filter((v) => v.status === 'approved' && v.active)

  const makeBooking = (i: number, status: BookingStatus, createdAt: number, date: string, slot: number, vendorOverride?: Vendor): Booking => {
    const c = customers[i % customers.length]
    const city = CITIES.find((x) => x.name === c.city)!
    const loc = city.localities.find((l) => l.name === c.locality) ?? city.localities[0]
    const opts = SERVICES.filter((s) => s.sectors.includes(c.sectorId) && !s.isBundle)
    const s = i % 4 === 0 && opts.some((o) => o.id === 'chiller') ? SERVICES.find((x) => x.id === 'chiller')! : pick(opts)
    const qty = s.unit === 'per TR' ? 120 + Math.floor(r() * 380) : s.unit === 'per sq ft' ? 800 + Math.floor(r() * 4000) : 2 + Math.floor(r() * 18)
    const items = [{ serviceId: s.id, qty, equipment: pick(s.equipment), size: s.sizes ? pick(s.sizes) : undefined }]
    seq += 1
    const id = `HV-${String(seq).padStart(5, '0')}`
    const candidates = approved.filter((v) => v.city === c.city && v.sectors.includes(c.sectorId) && v.services.includes(s.id))
    const vendor = vendorOverride ?? (candidates.length ? pick(candidates) : approved.find((v) => v.city === c.city) ?? approved[0])
    if (!vendor.services.includes(s.id)) vendor.services.push(s.id)
    if (!vendor.sectors.includes(c.sectorId)) vendor.sectors.push(c.sectorId)
    const emps = employees.filter((e) => e.vendorId === vendor.id)
    return {
      id, customerId: c.id, sectorId: c.sectorId, items, city: c.city, locality: loc.name, address: c.address, lat: loc.lat, lng: loc.lng,
      date, slot, contactName: c.contactName, contactPhone: c.phone, gst: c.gst, status, paymentStatus: 'paid', paymentMethod: pick(['UPI', 'Card', 'Net banking']),
      createdAt, price: priceItems(SERVICES, c.sectorId, items, 18), vendorId: vendor.id, employeeId: emps[i % emps.length]?.id,
      offerQueue: [], offered: [vendor.id], declined: [], expired: [], reschedules: 0, rescheduleFees: 0,
    }
  }

  const today = dateKey(now)
  const historical: Booking[] = []
  for (let i = 0; i < 120; i++) {
    const daysAgo = Math.floor((i / 120) * 89) + 1
    const date = addDays(today, -daysAgo)
    const slot = i % 3
    const createdAt = slotStart(date, slot) - (1 + (i % 3)) * 86400000
    const cancelled = i % 9 === 4
    const b = makeBooking(i, cancelled ? 'cancelled' : 'invoiced', createdAt, date, slot)
    const actorC = `Customer · ${customers.find((c) => c.id === b.customerId)!.name}`
    const actorV = `Vendor · ${vendors.find((v) => v.id === b.vendorId)!.name}`
    L(createdAt, actorC, 'booked', b.id, undefined, undefined, 'unpaid')
    L(createdAt + 60000, actorC, 'paid', b.id, undefined, 'unpaid', 'new', `Paid via ${b.paymentMethod}`)
    L(createdAt + 70000, 'System', 'offered', b.id, b.vendorId, 'new', 'offered')
    if (i % 7 === 2) {
      const other = approved.find((v) => v.city === b.city && v.id !== b.vendorId)
      if (other) {
        b.offered.unshift(other.id)
        b.expired.push({ vendorId: other.id, stage: 'accept', at: createdAt + 380000 })
        L(createdAt + 380000, 'System', 'expired', b.id, other.id, undefined, undefined, 'Accept window expired')
        L(createdAt + 381000, 'System', 'reassigned', b.id, b.vendorId, 'offered', 'offered')
      }
    }
    b.offerAt = createdAt + 400000
    b.acceptedAt = createdAt + 520000
    L(b.acceptedAt, actorV, 'accepted', b.id, b.vendorId, 'offered', 'accepted')
    if (cancelled) {
      b.employeeId = undefined
      b.cancel = { reason: pick(['Plans changed', 'Booked by mistake', 'Found another provider']), by: 'customer', refund: b.price.total, refundPct: 100, at: createdAt + 3600000 }
      b.paymentStatus = 'refunded'
      L(b.cancel.at, actorC, 'cancelled', b.id, b.vendorId, 'accepted', 'cancelled', b.cancel.reason)
      L(b.cancel.at + 1000, 'System', 'refunded', b.id, undefined, undefined, undefined, `₹${b.price.total} (100%)`)
    } else {
      b.assignedAt = createdAt + 800000
      b.startedAt = slotStart(date, slot) + 1800000
      b.completedAt = b.startedAt + (2 + (i % 3)) * 3600000
      b.completion = { checklist: COMPLETION_CHECKLIST, notes: 'Service completed as per scope. Readings shared with facility team.', photos: ['before_01.jpg', 'after_01.jpg'] }
      if (i % 11 === 3) {
        const amount = Math.round(b.price.base * 1.12)
        b.adjustment = { original: b.price.base, amount, reason: 'Additional units found on site', details: 'Two extra units in the plant room', status: 'approved', at: b.startedAt + 600000 }
        b.price.lines.push({ label: 'First-visit price adjustment', qty: 1, unit: 'adjustment', rate: amount - b.price.base, amount: amount - b.price.base })
        b.price.base = amount
        b.price.gst = Math.round(amount * 0.18)
        b.price.total = amount + b.price.gst
      }
      const emp = employees.find((e) => e.id === b.employeeId)
      L(b.assignedAt, actorV, 'assigned', b.id, b.vendorId, 'accepted', 'assigned', `Technician ${emp?.name}`)
      L(b.startedAt - 1800000, actorV, 'on the way', b.id, b.vendorId, 'assigned', 'on_the_way')
      L(b.startedAt, actorV, 'started', b.id, b.vendorId, 'on_the_way', 'in_progress')
      L(b.completedAt, actorV, 'completed', b.id, b.vendorId, 'in_progress', 'completed')
      historical.push(b)
    }
    bookings.push(b)
  }

  historical.sort((a, b) => a.completedAt! - b.completedAt!).forEach((b, k) => {
    const p = commissionPct(settings, b)
    const commission = Math.round((b.price.base * p) / 100)
    settings.invoiceSeq = k + 1
    const inv: Invoice = {
      id: `inv-${k + 1}`, number: `HVAC/${fyLabel(b.completedAt!)}/${String(k + 1).padStart(4, '0')}`, bookingId: b.id, customerId: b.customerId, vendorId: b.vendorId!,
      issuedAt: b.completedAt! + 60000, lines: b.price.lines, base: b.price.base, gstPct: 18, gst: b.price.gst, total: b.price.total,
      commissionPct: p, commission, payout: b.price.base - commission, settled: b.completedAt! < now - 21 * 86400000,
    }
    invoices.push(inv)
    b.invoiceId = inv.id
    L(inv.issuedAt, 'System', 'invoiced', b.id, b.vendorId, 'completed', 'invoiced', inv.number)
    if (k % 10 < 7) {
      const rating = Math.max(1, Math.min(5, Math.round(3.4 + r() * 1.8)))
      const comments = ['Team arrived on time and explained the readings clearly.', 'Good job on the chiller, will book again.', 'Work was fine but the technician was 30 minutes late.', 'Very professional crew, left the plant room spotless.', 'Average service, had to follow up twice.', 'Excellent, the AHUs are running much quieter now.', '']
      const f: Feedback = { id: `fb-${k + 1}`, bookingId: b.id, vendorId: b.vendorId!, customerId: b.customerId, rating, tags: FEEDBACK_TAGS.filter(() => r() > 0.6).slice(0, 3), comment: pick(comments), at: inv.issuedAt + 7200000, hidden: false, flagged: false }
      feedback.push(f)
      b.feedbackId = f.id
      L(f.at, `Customer · ${customers.find((c) => c.id === b.customerId)!.name}`, 'feedback', b.id, b.vendorId, undefined, undefined, `${rating} stars`)
    }
  })

  for (const v of vendors) {
    const list = feedback.filter((f) => f.vendorId === v.id)
    if (list.length) {
      v.rating = Math.round(((list.reduce((s, f) => s + f.rating, 0) / list.length) * 0.6 + v.rating * 0.4) * 100) / 100
      v.ratingCount = list.length
    }
  }

  const v1 = vendors[0]
  const live: [BookingStatus, number, number, number, Vendor | undefined][] = [
    ['offered', 0, 1, 0, v1], ['offered', 1, 1, 1, v1], ['offered', 2, 2, 2, vendors[1]], ['offered', 4, 2, 0, vendors[2]],
    ['accepted', 3, 1, 2, v1], ['accepted', 6, 2, 1, undefined], ['assigned', 1, 0, 2, v1], ['assigned', 5, 1, 0, vendors[3]], ['assigned', 7, 3, 1, undefined],
    ['on_the_way', 2, 0, 1, v1], ['in_progress', 0, 0, 0, v1], ['in_progress', 8, 0, 0, undefined], ['price_pending', 4, 0, 1, v1],
    ['awaiting_vendor', 11, 2, 2, undefined], ['new', 10, 3, 0, undefined],
  ]
  const hours = new Date(now).getHours()
  live.forEach(([status, ci, dayOffset, slot0, vendor], k) => {
    let slot = slot0
    let offset = dayOffset
    if (offset === 0 && ['offered', 'accepted', 'assigned', 'new', 'awaiting_vendor'].includes(status) && hours >= 14) offset = 1
    if (offset === 0 && ['in_progress', 'on_the_way', 'price_pending'].includes(status)) slot = Math.min(2, Math.max(0, Math.floor((Math.min(16, Math.max(8, hours)) - 8) / 3)))
    const date = addDays(today, offset)
    const createdAt = now - (k + 1) * 9 * 60000
    const b = makeBooking(ci, status, createdAt, date, slot, vendor)
    const actorC = `Customer · ${customers.find((c) => c.id === b.customerId)!.name}`
    L(createdAt, actorC, 'booked', b.id, undefined, undefined, 'unpaid')
    L(createdAt + 30000, actorC, 'paid', b.id, undefined, 'unpaid', 'new', `Paid via ${b.paymentMethod}`)
    if (status === 'new' || status === 'awaiting_vendor') {
      b.vendorId = undefined
      b.employeeId = undefined
      b.offered = []
      if (status === 'awaiting_vendor') L(createdAt + 60000, 'System', 'awaiting vendor', b.id, undefined, 'new', 'awaiting_vendor', 'No eligible vendor left in range')
    } else {
      b.offerAt = status === 'offered' ? now - 60000 * (k % 3) : createdAt + 60000
      L(b.offerAt, 'System', 'offered', b.id, b.vendorId, 'new', 'offered')
      if (status !== 'offered') {
        b.acceptedAt = status === 'accepted' ? now - 90000 : createdAt + 180000
        L(b.acceptedAt, `Vendor · ${vendors.find((v) => v.id === b.vendorId)!.name}`, 'accepted', b.id, b.vendorId, 'offered', 'accepted')
      }
      if (status === 'offered' || status === 'accepted') b.employeeId = undefined
      if (['assigned', 'on_the_way', 'in_progress', 'price_pending'].includes(status)) {
        b.assignedAt = createdAt + 300000
        L(b.assignedAt, `Vendor · ${vendors.find((v) => v.id === b.vendorId)!.name}`, 'assigned', b.id, b.vendorId, 'accepted', 'assigned')
      }
      if (['in_progress', 'price_pending'].includes(status)) {
        b.startedAt = now - 40 * 60000
        L(b.startedAt, `Vendor · ${vendors.find((v) => v.id === b.vendorId)!.name}`, 'started', b.id, b.vendorId, 'assigned', 'in_progress')
      }
      if (status === 'price_pending') {
        const amount = Math.round(b.price.base * 1.18)
        b.adjustment = { original: b.price.base, amount, reason: 'Equipment capacity larger than declared', details: 'Units on site are higher capacity than booked', status: 'pending', at: now - 10 * 60000 }
        L(b.adjustment.at, `Vendor · ${v1.name}`, 'price adjustment proposed', b.id, b.vendorId, 'in_progress', 'price_pending')
      }
    }
    bookings.push(b)
  })

  log.sort((a, b) => b.at - a.at)
  bookings.sort((a, b) => b.createdAt - a.createdAt)
  const notifications = [
    { id: 'n-1', at: now - 300000, role: 'admin' as const, title: 'New vendor request', body: `${vendors[15].name} submitted a registration.`, read: false, href: '/admin/vendor-requests' },
    { id: 'n-2', at: now - 200000, role: 'admin' as const, title: 'Booking awaiting vendor', body: 'A booking in Mumbai has no eligible vendor in range.', read: false, href: '/admin/bookings' },
    { id: 'n-3', at: now - 120000, role: 'vendor' as const, targetId: 'v-1', title: 'New booking offer', body: 'Two new offers are waiting for your response.', read: false, href: '/vendor/orders' },
    { id: 'n-4', at: now - 100000, role: 'customer' as const, targetId: customers[4].id, title: 'Price approval needed', body: 'Your vendor proposed an adjusted price.', read: false, href: '/my-bookings' },
  ]
  return {
    version: 2, seededAt: now, sectors: SECTORS, services: SERVICES.map((s) => ({ ...s })), cities: CITIES,
    vendors, employees, customers, bookings, log, notifications, invoices, feedback, settings, bookingSeq: seq,
  }
}
