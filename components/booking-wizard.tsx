'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Minus, Plus, ShieldCheck, Trash2, Wallet } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { SLOTS } from '@/lib/config'
import { useAct, useApi, useCities, useMe, useNow, usePublicSettings, useSectors, useSectorServices } from '@/lib/hooks'
import type { BookingItem, CustomerBooking, Price, Sector, Service } from '@/lib/types'
import { addDays, cn, fmtDate, GST_RE, inr, PHONE_RE, slotStart, today } from '@/lib/utils'
import type { Profile } from './account'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Textarea } from './kit'
import { usePay } from './pay'
import { SectorIcon } from './sector-icon'
import { Loading } from './shell'
import { PriceBreakdown } from './status'

const STEPS = ['Sector', 'Services', 'Site & slot', 'Contact', 'Review & pay']

type Draft = { sectorId: string; items: BookingItem[]; cityId: string; localityId: string; address: string; date: string; slot: number; companyName: string; contactName: string; contactPhone: string; gstin: string; notes: string }
type Saved = { draft: Draft; step: number }
const blank = (): Draft => ({ sectorId: '', items: [], cityId: '', localityId: '', address: '', date: addDays(today(), 1), slot: 0, companyName: '', contactName: '', contactPhone: '', gstin: '', notes: '' })
/** A guest's booking lives only in memory while they sign in. After that it is saved to their account. */
const guest: { saved: Saved | null } = { saved: null }
const keepGuest = (x: Saved | null) => { guest.saved = x }
/** Smallest first. */
const sizesOf = (s: Service) => Object.entries(s.sizes ?? {}).sort((a, b) => a[1] - b[1]).map(([name]) => name)
const rateFor = (s: Service, sector?: Sector) => Math.round((s.price * (sector?.factor ?? 1)) / 100) * 100

export function BookingWizard() {
  const { me, loading } = useMe()
  const customer = me?.role === 'customer'
  // Read once: later saves must not overwrite what is being typed.
  const saved = useQuery<{ data: Saved | null }>({ queryKey: ['draft', me?.userId], queryFn: () => api.get('/booking-drafts/current'), enabled: customer, staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false })
  const profile = useApi<Profile>(customer ? '/customer/profile' : null)
  const params = useSearchParams()
  if (loading || (customer && (saved.isPending || profile.isPending))) return <Loading />
  const from = guest.saved ?? saved.data?.data ?? null
  const p = profile.data
  const draft: Draft = { ...blank(), ...from?.draft }
  if (p) Object.assign(draft, { companyName: draft.companyName || p.companyName, contactName: draft.contactName || p.contactName, contactPhone: draft.contactPhone || p.phone, gstin: draft.gstin || p.gstin, address: draft.address || p.address })
  if (draft.date < today()) draft.date = addDays(today(), 1)
  let step = Math.min(from?.step ?? 0, STEPS.length - 1)
  const sector = params.get('sector')
  if (sector && sector !== draft.sectorId) { Object.assign(draft, { sectorId: sector, items: [] }); step = 1 }
  return <Wizard key={me?.userId ?? 'guest'} start={{ draft, step }} customer={customer} otherRole={!!me && !customer} />
}

function Wizard({ start, customer, otherRole }: { start: Saved; customer: boolean; otherRole: boolean }) {
  const router = useRouter()
  const { run, busy } = useAct()
  const [step, setStep] = useState(start.step)
  const [dir, setDir] = useState(1)
  const [draft, setDraft] = useState(start.draft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [created, setCreated] = useState<string | null>(null)
  const booked = useRef(false)
  const now = useNow(15_000)
  const { pay: openPay, paying, dialog, testing } = usePay((n) => router.push(`/my-bookings/detail?id=${n}`))
  const sectors = useSectors()
  const cities = useCities()
  const settings = usePublicSettings()
  const loaded = useSectorServices(draft.sectorId)
  const services = loaded ?? []
  const qc = useQueryClient()

  useEffect(() => {
    // An untouched form is not kept: after signing in it would replace the one saved in the account.
    if (!customer) { keepGuest(draft.items.length ? { draft, step } : null); return }
    if (booked.current) return
    const t = setTimeout(() => { if (!booked.current) api.put('/booking-drafts/current', { data: { draft, step } }).then(() => keepGuest(null)).catch(() => {}) }, 700)
    return () => clearTimeout(t)
  }, [draft, step, customer])

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const sector = sectors?.find((s) => s.id === draft.sectorId)
  const city = cities?.find((c) => c.id === draft.cityId)
  // The server calculates every price. This only asks for it.
  const countable = draft.items.filter((i) => (i.bundle ? i.bundle.some((b) => b.count > 0) : i.qty > 0 && i.qty <= 100000))
  const quoteBody = { sectorId: draft.sectorId, items: countable }
  const quote = useQuery<Price & { gstPct: number }, ApiError>({ queryKey: ['quote', quoteBody], queryFn: () => api.post('/pricing/quote', quoteBody), enabled: countable.length > 0, placeholderData: (x) => x })
  const slotBody = { sectorId: draft.sectorId, items: countable, localityId: draft.localityId }
  const free = useQuery<{ date: string; slots: { vendors: number; past: boolean }[] }[], ApiError>({ queryKey: ['availability', slotBody], queryFn: () => api.post('/availability', slotBody), enabled: step === 2 && countable.length > 0 && !!draft.localityId })
  const price = countable.length ? quote.data : undefined
  // A saved booking can hold a service that has been switched off since.
  const offered = (id: string) => !loaded || loaded.some((s) => s.id === id)
  const gone = draft.items.some((i) => !offered(i.serviceId) || i.bundle?.some((b) => !offered(b.serviceId)))
  const removeGone = () => {
    set({ items: draft.items.filter((i) => offered(i.serviceId)).map((i) => (i.bundle ? { ...i, bundle: i.bundle.filter((b) => offered(b.serviceId)) } : i)) })
    setErrors({})
    setDir(-1)
    setStep(1)
  }
  // An old draft or a shared link can name a sector that is not open.
  const closed = !!sectors && !!draft.sectorId && !sector?.enabled
  const from = settings && !settings.ratesConfirmed ? 'from ' : ''
  const refused = !!quote.error
  useEffect(() => { if (refused) void qc.invalidateQueries({ queryKey: [`/sectors/${draft.sectorId}/services`] }) }, [refused, draft.sectorId, qc])

  const validate = (s: number) => {
    const e: Record<string, string> = {}
    if (s === 0 && !draft.sectorId) e.sector = 'Choose a sector to continue.'
    if (s === 1) {
      if (!draft.items.length) e.items = 'Add at least one service.'
      draft.items.forEach((i, k) => {
        if (i.bundle) {
          if (!i.bundle.some((b) => b.count > 0)) e[`q${k}`] = 'Add equipment counts to the AMC bundle.'
        } else if (!(i.qty > 0)) e[`q${k}`] = 'Quantity must be at least 1.'
        else if (i.qty > 100000) e[`q${k}`] = 'Quantity looks too large.'
      })
    }
    if (s === 2) {
      if (!draft.localityId) e.localityId = 'Choose your city and locality.'
      if (draft.address.trim().length < 5) e.address = 'Enter the site address.'
      if (slotStart(draft.date, draft.slot) < now) e.slot = 'This slot has already started. Pick a later one.'
    }
    if (s === 3) {
      if (draft.companyName.trim().length < 2) e.companyName = 'Enter the company name for the invoice.'
      if (draft.contactName.trim().length < 2) e.contactName = 'Enter the site contact name.'
      if (!PHONE_RE.test(draft.contactPhone)) e.contactPhone = 'Enter a valid 10-digit Indian mobile number.'
      if (draft.gstin && !GST_RE.test(draft.gstin)) e.gstin = 'GSTIN format looks wrong, for example 36AABCW1234F1Z5.'
    }
    setErrors(e)
    return !Object.keys(e).length
  }
  const go = (n: number) => {
    if (n > step && !validate(step)) return
    setDir(n > step ? 1 : -1)
    setStep(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const addService = (id: string) => {
    const s = services.find((x) => x.id === id)!
    if (draft.items.some((i) => i.serviceId === id)) return
    const item: BookingItem = s.isBundle
      ? { serviceId: id, qty: 1, equipment: s.equipment[0], bundle: services.filter((x) => !x.isBundle).slice(0, 3).map((x) => ({ serviceId: x.id, count: 0 })) }
      : { serviceId: id, qty: s.unit === 'per TR' ? 100 : s.unit === 'per sq ft' ? 500 : 1, equipment: s.equipment[0], size: s.sizes ? sizesOf(s)[0] : undefined }
    set({ items: [...draft.items, item] })
  }
  /** Equipment types this contract does not list yet. The server accepts each one once. */
  const unused = (i: BookingItem) => services.filter((x) => !x.isBundle && !i.bundle?.some((b) => b.serviceId === x.id))
  const updateItem = (k: number, patch: Partial<BookingItem>) => set({ items: draft.items.map((i, x) => (x === k ? { ...i, ...patch } : i)) })

  const confirm = async () => {
    if (created) return openPay(created)
    for (const n of [0, 1, 2, 3]) if (!validate(n)) { setDir(-1); setStep(n); return }
    booked.current = true
    const r = await run('book', () => api.post<CustomerBooking>('/bookings', { ...draft, expectedTotal: price?.total }))
    if (!r.ok) {
      booked.current = false
      setErrors(r.error.fields)
      const f = Object.keys(r.error.fields)
      if (f.some((k) => ['slot', 'date', 'localityId', 'address'].includes(k))) setStep(2)
      else if (f.some((k) => ['companyName', 'contactName', 'contactPhone', 'gstin'].includes(k))) setStep(3)
      return
    }
    keepGuest(null)
    if (r.data.status !== 'unpaid') return router.push(`/my-bookings/detail?id=${r.data.number}`)
    setCreated(r.data.number)
    await openPay(r.data.number)
  }
  const dates = Array.from({ length: 14 }, (_, i) => addDays(today(), i))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="New booking" title="Book an HVAC service" description={customer ? 'Your progress is saved to your account, so you can leave and come back.' : 'Check prices first. You only sign in at the end.'} />
      <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Booking steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={i > step || !!created}
              onClick={() => go(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn('flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition', i === step ? 'bg-brand text-primary-foreground' : i < step ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}
            >
              <span className="flex size-5 items-center justify-center rounded-full bg-card/30 text-xs">{i < step ? <Check className="size-3" /> : i + 1}</span>
              {s}
            </button>
            {i < STEPS.length - 1 && <span className="h-px w-4 bg-border" aria-hidden />}
          </li>
        ))}
      </ol>

      {closed && (
        <Card role="alert" className="flex flex-wrap items-center justify-between gap-3 border-warning/50 p-4">
          <span className="flex items-center gap-3 text-sm"><AlertTriangle className="size-5 shrink-0 text-warning" /> {sector ? `${sector.name} is not open for bookings yet.` : 'This sector is not open for bookings yet.'}</span>
          <Button variant="outline" onClick={() => { set({ sectorId: '', items: [] }); setErrors({}); setDir(-1); setStep(0) }}>Choose another sector</Button>
        </Card>
      )}
      {sector?.exclusion && !closed && (
        <div className="flex gap-2 rounded-xl bg-warning/12 p-3 text-sm text-warning">
          <AlertTriangle className="size-4 shrink-0" /> {sector.exclusion}
        </div>
      )}
      {gone && !closed && (
        <Card role="alert" className="flex flex-wrap items-center justify-between gap-3 border-warning/50 p-4">
          <span className="flex items-center gap-3 text-sm"><AlertTriangle className="size-5 shrink-0 text-warning" /> A service you picked earlier is no longer available. Remove it to continue.</span>
          <Button variant="outline" onClick={removeGone}><Trash2 /> Remove it</Button>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 overflow-hidden">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ type: 'spring', stiffness: 320, damping: 32 }}>
              {step === 0 && (
                <Card>
                  <CardHeader title="Which kind of facility?" description="Services and prices adjust to the sector you pick." />
                  {sectors && !sectors.length && <p className="px-5 pt-5 text-sm text-muted-foreground">Nothing can be booked yet. Please check back soon.</p>}
                  <div className="grid gap-3 p-5 sm:grid-cols-2" role="radiogroup" aria-label="Sector">
                    {sectors?.map((s) => {
                      const on = s.enabled
                      const selected = draft.sectorId === s.id
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={!on}
                          onClick={() => set({ sectorId: s.id, items: selected ? draft.items : [] })}
                          className={cn('flex gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50', selected ? 'ring-brand shadow-md' : 'border-border hover:border-primary/40')}
                        >
                          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', selected ? 'bg-brand text-primary-foreground' : 'bg-secondary text-primary')}>
                            <SectorIcon name={s.icon} className="size-5" />
                          </span>
                          <span className="flex flex-col gap-1">
                            <span className="flex flex-wrap items-center gap-2 font-semibold">
                              {s.name} {!on && <Badge>Coming soon</Badge>}
                            </span>
                            <span className="text-pretty text-xs leading-relaxed text-muted-foreground">{s.description}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  {errors.sector && <p role="alert" className="px-5 pb-5 text-sm text-destructive">{errors.sector}</p>}
                </Card>
              )}

              {step === 1 && (
                <Card>
                  <CardHeader title={sector ? `Services for ${sector.short}` : 'Services'} description="Add one or more services, then set equipment type and quantity." />
                  <div className="flex flex-col gap-5 p-5">
                    <div className="flex flex-wrap gap-2">
                      {services.map((s) => {
                        const added = draft.items.some((i) => i.serviceId === s.id)
                        return (
                          <button key={s.id} type="button" onClick={() => addService(s.id)} disabled={added} className={cn('flex items-center gap-2 rounded-3xl border px-3 py-1.5 text-left text-sm transition [&_svg]:shrink-0', added ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/50')}>
                            {added ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} {s.name}
                            <span className="text-xs text-muted-foreground">{from}{inr(rateFor(s, sector))} {s.unit}</span>
                          </button>
                        )
                      })}
                    </div>
                    {errors.items && <p role="alert" className="text-sm text-destructive">{errors.items}</p>}
                    <AnimatePresence initial={false}>
                      {draft.items.map((item, k) => {
                        const s = services.find((x) => x.id === item.serviceId)
                        if (!s) return null
                        return (
                          <motion.div key={item.serviceId} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-muted/30 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-col">
                                  <span className="font-semibold">{s.name}</span>
                                  <span className="text-xs text-muted-foreground">{from}{inr(rateFor(s, sector))} {s.unit}</span>
                                </div>
                                <Button size="icon" variant="ghost" aria-label={`Remove ${s.name}`} onClick={() => set({ items: draft.items.filter((_, x) => x !== k) })}>
                                  <Trash2 />
                                </Button>
                              </div>
                              {s.isBundle ? (
                                <div className="flex flex-col gap-3">
                                  <p className="text-sm text-muted-foreground">Build your AMC: choose the equipment categories and how many of each are covered.</p>
                                  {item.bundle!.map((b, bi) => (
                                    <div key={bi} className="flex flex-wrap items-center gap-2">
                                      <Select aria-label="Equipment category" className="min-w-40 flex-1" value={b.serviceId} onChange={(e) => updateItem(k, { bundle: item.bundle!.map((x, y) => (y === bi ? { ...x, serviceId: e.target.value } : x)) })}>
                                        {services.filter((x) => !x.isBundle && (x.id === b.serviceId || unused(item).includes(x))).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                                      </Select>
                                      <Stepper value={b.count} onChange={(v) => updateItem(k, { bundle: item.bundle!.map((x, y) => (y === bi ? { ...x, count: v } : x)) })} label="Equipment count" />
                                    </div>
                                  ))}
                                  {unused(item).length > 0 && <Button size="sm" variant="outline" className="self-start" onClick={() => updateItem(k, { bundle: [...item.bundle!, { serviceId: unused(item)[0].id, count: 1 }] })}>
                                    <Plus /> Add category
                                  </Button>}
                                </div>
                              ) : (
                                <div className="grid gap-3 sm:grid-cols-3">
                                  <Field label="Equipment type" htmlFor={`eq-${k}`}>
                                    <Select id={`eq-${k}`} value={item.equipment} onChange={(e) => updateItem(k, { equipment: e.target.value })}>
                                      {s.equipment.map((x) => <option key={x}>{x}</option>)}
                                    </Select>
                                  </Field>
                                  {s.sizes && (
                                    <Field label="Size" htmlFor={`sz-${k}`}>
                                      <Select id={`sz-${k}`} value={item.size} onChange={(e) => updateItem(k, { size: e.target.value })}>
                                        {sizesOf(s).map((x) => <option key={x}>{x}</option>)}
                                      </Select>
                                    </Field>
                                  )}
                                  <Field label={s.qtyLabel} htmlFor={`q-${k}`} error={errors[`q${k}`]}>
                                    <Input id={`q-${k}`} type="number" min={1} inputMode="numeric" value={item.qty || ''} aria-invalid={!!errors[`q${k}`]} onChange={(e) => updateItem(k, { qty: Number(e.target.value) })} />
                                  </Field>
                                </div>
                              )}
                              {s.isBundle && errors[`q${k}`] && <p role="alert" className="text-xs text-destructive">{errors[`q${k}`]}</p>}
                            </div>
                          </motion.div>
                        )
                      })}
                    </AnimatePresence>
                  </div>
                </Card>
              )}

              {step === 2 && (
                <Card>
                  <CardHeader title="Site location and time slot" description="Slots show how many vendors near your site can take the job." />
                  <div className="flex flex-col gap-5 p-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="City" htmlFor="city">
                        <Select id="city" value={draft.cityId} onChange={(e) => set({ cityId: e.target.value, localityId: '' })}>
                          <option value="" disabled>Choose a city</option>
                          {cities?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </Select>
                      </Field>
                      <Field label="Locality" htmlFor="loc" error={errors.localityId}>
                        <Select id="loc" value={draft.localityId} disabled={!city} aria-invalid={!!errors.localityId} onChange={(e) => set({ localityId: e.target.value })}>
                          <option value="" disabled>{city ? 'Choose a locality' : 'Choose a city first'}</option>
                          {city?.localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </Select>
                      </Field>
                    </div>
                    <Field label="Site address" htmlFor="addr" error={errors.address}>
                      <Input id="addr" value={draft.address} aria-invalid={!!errors.address} onChange={(e) => set({ address: e.target.value })} placeholder="Building, plot, landmark" />
                    </Field>
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium">Date</span>
                      <div className="flex gap-2 overflow-x-auto pb-1" role="radiogroup" aria-label="Date">
                        {dates.map((d) => (
                          <button key={d} type="button" role="radio" aria-checked={draft.date === d} onClick={() => set({ date: d })} className={cn('flex shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-xs transition', draft.date === d ? 'ring-brand font-semibold' : 'border-border hover:border-primary/40')}>
                            {fmtDate(d)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Time slot">
                      {SLOTS.map((s) => {
                        const at = free.data?.find((x) => x.date === draft.date)?.slots[s.id]
                        const n = at?.vendors ?? 0
                        const past = at?.past ?? false
                        return (
                          <button key={s.id} type="button" role="radio" aria-checked={draft.slot === s.id} disabled={past} onClick={() => set({ slot: s.id })} className={cn('flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition disabled:opacity-40', draft.slot === s.id ? 'ring-brand' : 'border-border hover:border-primary/40')}>
                            <span className="text-sm font-semibold">{s.label}</span>
                            <span className={cn('text-xs', past || !at ? 'text-muted-foreground' : n ? 'text-success' : 'text-destructive')}>{past ? 'Slot passed' : !at ? (draft.localityId ? 'Checking vendors…' : 'Choose a locality') : n ? `${n} vendor${n > 1 ? 's' : ''} available` : 'No vendor in range, you can still book'}</span>
                          </button>
                        )
                      })}
                    </div>
                    {errors.slot && <p role="alert" className="text-sm text-destructive">{errors.slot}</p>}
                  </div>
                </Card>
              )}

              {step === 3 && (
                <Card>
                  <CardHeader title="Site contact and billing" description="The technician will call this number on arrival." />
                  <div className="grid gap-4 p-5 sm:grid-cols-2">
                    <Field label="Company name" htmlFor="co" error={errors.companyName}>
                      <Input id="co" value={draft.companyName} aria-invalid={!!errors.companyName} onChange={(e) => set({ companyName: e.target.value })} />
                    </Field>
                    <Field label="Contact name" htmlFor="cn" error={errors.contactName}>
                      <Input id="cn" value={draft.contactName} aria-invalid={!!errors.contactName} onChange={(e) => set({ contactName: e.target.value })} />
                    </Field>
                    <Field label="Mobile number" htmlFor="cp" error={errors.contactPhone}>
                      <Input id="cp" inputMode="numeric" maxLength={10} value={draft.contactPhone} aria-invalid={!!errors.contactPhone} onChange={(e) => set({ contactPhone: e.target.value.replace(/\D/g, '') })} placeholder="98480 12345" />
                    </Field>
                    <Field label="GSTIN (optional)" htmlFor="gst" error={errors.gstin} hint="Add it to claim input tax credit on the invoice.">
                      <Input id="gst" value={draft.gstin} aria-invalid={!!errors.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} maxLength={15} />
                    </Field>
                    <Field label="Notes for the vendor (optional)" htmlFor="nt" className="sm:col-span-2">
                      <Textarea id="nt" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Access instructions, gate pass, plant room location" />
                    </Field>
                  </div>
                </Card>
              )}

              {step === 4 && (
                <Card>
                  <CardHeader title="Review and pay" description={settings?.paymentFlow !== 'B' ? 'Check everything, then pay to confirm.' : 'No payment now. You pay the vendor after the job.'} />
                  <div className="flex flex-col gap-5 p-5">
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted-foreground">Sector</dt><dd className="font-medium">{sector?.name}</dd></div>
                      <div><dt className="text-muted-foreground">Site</dt><dd className="font-medium">{draft.address}, {city?.localities.find((l) => l.id === draft.localityId)?.name}, {city?.name}</dd></div>
                      <div><dt className="text-muted-foreground">Slot</dt><dd className="font-medium">{fmtDate(draft.date)} · {SLOTS[draft.slot].label}</dd></div>
                      <div><dt className="text-muted-foreground">Contact</dt><dd className="font-medium">{draft.contactName} · {draft.contactPhone}</dd></div>
                    </dl>
                    {!customer ? (
                      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4">
                        <p className="text-sm font-medium">{otherRole ? 'You are signed in with a vendor or admin account. Sign out, then use a customer account to book.' : 'Sign in or create an account to confirm. Your booking stays filled in.'}</p>
                        {!otherRole && <div className="flex flex-wrap gap-2"><Link href="/signup?next=/book" className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-sm font-medium text-primary-foreground">Create account</Link><Link href="/login?next=/book" className="inline-flex h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium">Sign in</Link></div>}
                      </div>
                    ) : settings?.paymentFlow !== 'B' ? (
                      <div className="flex items-center gap-3 rounded-xl bg-secondary p-3 text-sm"><ShieldCheck className="size-4 shrink-0 text-primary" /> Pay by UPI, card or net banking in the next step.</div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-xl bg-secondary p-3 text-sm"><Wallet className="size-4 shrink-0 text-primary" /> Pay the vendor after the service is complete.</div>
                    )}
                  </div>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => go(step - 1)} disabled={step === 0 || !!created}>
              <ArrowLeft /> Back
            </Button>
            {step < 4 ? (
              <Button onClick={() => go(step + 1)} disabled={closed}>
                Continue <ArrowRight />
              </Button>
            ) : (
              <Button size="lg" onClick={confirm} loading={busy === 'book' || paying || testing} disabled={!customer || !price || closed}>
                {settings?.paymentFlow !== 'B' ? `Pay ${price ? inr(price.total) : ''}` : 'Confirm booking'}
              </Button>
            )}
          </div>
          {created && !testing && <p className="mt-3 rounded-xl bg-muted p-3 text-sm">{created} is saved and held for you. <Link className="font-medium text-primary" href={`/my-bookings/detail?id=${created}`}>Open booking</Link></p>}
          {dialog}
        </div>

        <Card className="lg:sticky lg:top-24">
          <CardHeader title="Price summary" description={sector ? sector.name : 'Pick a sector to start'} />
          <div className="p-5">
            {quote.error ? <p role="alert" className="text-sm text-destructive">{quote.error.message}</p> : price ? <PriceBreakdown price={price} gstPct={price.gstPct} animated /> : <p className="text-sm text-muted-foreground">Add services to see the price with GST.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center rounded-xl border border-input bg-card">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className="flex items-center justify-center p-2.5 text-muted-foreground hover:text-foreground"><Minus className="size-4" /></button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} className="flex items-center justify-center p-2.5 text-muted-foreground hover:text-foreground"><Plus className="size-4" /></button>
    </div>
  )
}
