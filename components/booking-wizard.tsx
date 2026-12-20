'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CreditCard, Landmark, Minus, Plus, Smartphone, Trash2, Wallet } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { createBooking, payBooking, type Draft } from '@/lib/actions'
import { CITIES, DRAFT_KEY, SLOTS } from '@/lib/config'
import { slotAvailability } from '@/lib/matching'
import { priceItems, rateFor } from '@/lib/pricing'
import { useStore } from '@/lib/store'
import type { BookingItem } from '@/lib/types'
import { addDays, cn, dateKey, fmtDate, GST_RE, inr, PHONE_RE, slotStart } from '@/lib/utils'
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Textarea } from './kit'
import { SectorIcon } from './sector-icon'
import { PriceBreakdown } from './status'

const STEPS = ['Sector', 'Services', 'Site & slot', 'Contact', 'Review & pay']

const blank = (): Draft => ({ sectorId: '', items: [], city: 'Hyderabad', locality: 'HITEC City', address: '', lat: 17.4474, lng: 78.3762, date: addDays(dateKey(Date.now()), 1), slot: 0, contactName: '', contactPhone: '', gst: '', notes: '' })

export function BookingWizard() {
  const { data, session, setSession, act, toast } = useStore()
  const router = useRouter()
  const params = useSearchParams()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [draft, setDraft] = useState<Draft>(blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [method, setMethod] = useState('UPI')
  const [paying, setPaying] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const customer = data.customers.find((c) => c.id === session.customerId)

  useEffect(() => {
    let d = blank()
    try {
      const saved = localStorage.getItem(DRAFT_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        d = { ...d, ...parsed.draft }
        setStep(parsed.step ?? 0)
      }
    } catch {}
    const sector = params.get('sector')
    if (sector && sector !== d.sectorId) {
      d = { ...d, sectorId: sector, items: [] }
      setStep(1)
    }
    setDraft(d)
    setLoaded(true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (loaded) localStorage.setItem(DRAFT_KEY, JSON.stringify({ draft, step }))
  }, [draft, step, loaded])

  useEffect(() => {
    if (customer && !draft.contactName && loaded)
      setDraft((d) => ({ ...d, contactName: customer.contactName, contactPhone: customer.phone, gst: customer.gst, address: d.address || customer.address }))
  }, [customer, loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const sector = data.sectors.find((s) => s.id === draft.sectorId)
  const services = data.services.filter((s) => s.active && s.sectors.includes(draft.sectorId))
  const price = useMemo(() => priceItems(data.services, draft.sectorId, draft.items, data.settings.gst), [data.services, draft.sectorId, draft.items, data.settings.gst])
  const city = CITIES.find((c) => c.name === draft.city)!

  const validate = (s: number) => {
    const e: Record<string, string> = {}
    if (s === 0 && !draft.sectorId) e.sector = 'Choose a sector to continue.'
    if (s === 1) {
      if (!draft.items.length) e.items = 'Add at least one service.'
      draft.items.forEach((i, k) => {
        const svc = data.services.find((x) => x.id === i.serviceId)
        if (svc?.isBundle) {
          if (!i.bundle?.some((b) => b.count > 0)) e[`q${k}`] = 'Add equipment counts to the AMC bundle.'
        } else if (!(i.qty > 0)) e[`q${k}`] = 'Quantity must be at least 1.'
        else if (i.qty > 100000) e[`q${k}`] = 'Quantity looks too large.'
      })
    }
    if (s === 2) {
      if (draft.address.trim().length < 5) e.address = 'Enter the site address.'
      if (slotStart(draft.date, draft.slot) < Date.now()) e.slot = 'This slot has already started. Pick a later one.'
    }
    if (s === 3) {
      if (draft.contactName.trim().length < 2) e.contactName = 'Enter the site contact name.'
      if (!PHONE_RE.test(draft.contactPhone)) e.contactPhone = 'Enter a valid 10-digit Indian mobile number.'
      if (draft.gst && !GST_RE.test(draft.gst.toUpperCase())) e.gst = 'GSTIN format looks wrong, for example 36AABCW1234F1Z5.'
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
    const s = data.services.find((x) => x.id === id)!
    if (draft.items.some((i) => i.serviceId === id)) return
    const item: BookingItem = s.isBundle
      ? { serviceId: id, qty: 1, equipment: s.equipment[0], bundle: services.filter((x) => !x.isBundle).slice(0, 3).map((x) => ({ serviceId: x.id, count: 0 })) }
      : { serviceId: id, qty: s.unit === 'per TR' ? 100 : s.unit === 'per sq ft' ? 500 : 1, equipment: s.equipment[0], size: s.sizes?.[0] }
    set({ items: [...draft.items, item] })
  }
  const updateItem = (k: number, patch: Partial<BookingItem>) => set({ items: draft.items.map((i, x) => (x === k ? { ...i, ...patch } : i)) })

  const pay = () => {
    if (!customer) return
    setPaying(true)
    setTimeout(() => {
      const created = act((d, c) => createBooking(d, c, customer.id, { ...draft, gst: draft.gst.toUpperCase() }), { silent: true })
      if (!created.ok) {
        toast(created.message!, 'error')
        setPaying(false)
        return
      }
      const r = act((d, c) => payBooking(d, c, created.id!, method), { silent: true })
      localStorage.removeItem(DRAFT_KEY)
      toast(r.ok ? 'Booking confirmed' : r.message!, r.ok ? 'success' : 'error', r.ok ? `${created.id} is being matched with the nearest vendor.` : undefined)
      router.push(`/my-bookings/${created.id}`)
    }, 1100)
  }

  const dates = Array.from({ length: 14 }, (_, i) => addDays(dateKey(Date.now()), i))
  const availability = (date: string, slot: number) =>
    draft.items.length ? slotAvailability(data, { sectorId: draft.sectorId, items: draft.items, lat: draft.lat, lng: draft.lng, date, slot, offered: [] }) : 0

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="New booking" title="Book an HVAC service" description="Your progress is saved automatically, so you can leave and come back." />
      <ol className="flex gap-2 overflow-x-auto pb-1" aria-label="Booking steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={i > step}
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

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 overflow-hidden">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ type: 'spring', stiffness: 320, damping: 32 }}>
              {step === 0 && (
                <Card>
                  <CardHeader title="Which kind of facility?" description="Services and prices adjust to the sector you pick." />
                  <div className="grid gap-3 p-5 sm:grid-cols-2" role="radiogroup" aria-label="Sector">
                    {data.sectors.map((s) => {
                      const on = data.settings.enabledSectors.includes(s.id)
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
                  {sector?.exclusion && (
                    <div className="mx-5 mb-5 flex gap-2 rounded-xl bg-warning/12 p-3 text-sm text-warning">
                      <AlertTriangle className="size-4 shrink-0" /> {sector.exclusion}
                    </div>
                  )}
                  {errors.sector && <p role="alert" className="px-5 pb-5 text-sm text-destructive">{errors.sector}</p>}
                </Card>
              )}

              {step === 1 && (
                <Card>
                  <CardHeader title={`Services for ${sector?.short}`} description="Add one or more services, then set equipment type and quantity." />
                  <div className="flex flex-col gap-5 p-5">
                    <div className="flex flex-wrap gap-2">
                      {services.map((s) => {
                        const added = draft.items.some((i) => i.serviceId === s.id)
                        return (
                          <button key={s.id} type="button" onClick={() => addService(s.id)} disabled={added} className={cn('flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition', added ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/50')}>
                            {added ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} {s.name}
                            <span className="text-xs text-muted-foreground">{inr(rateFor(s, draft.sectorId))} {s.unit}</span>
                          </button>
                        )
                      })}
                    </div>
                    {errors.items && <p role="alert" className="text-sm text-destructive">{errors.items}</p>}
                    <AnimatePresence initial={false}>
                      {draft.items.map((item, k) => {
                        const s = data.services.find((x) => x.id === item.serviceId)!
                        return (
                          <motion.div key={item.serviceId} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                            <div className="flex flex-col gap-4 rounded-2xl border border-border bg-muted/30 p-4">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex flex-col">
                                  <span className="font-semibold">{s.name}</span>
                                  <span className="text-xs text-muted-foreground">{inr(rateFor(s, draft.sectorId))} {s.unit}</span>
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
                                      <Select aria-label="Equipment category" className="flex-1" value={b.serviceId} onChange={(e) => updateItem(k, { bundle: item.bundle!.map((x, y) => (y === bi ? { ...x, serviceId: e.target.value } : x)) })}>
                                        {services.filter((x) => !x.isBundle).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                                      </Select>
                                      <Stepper value={b.count} onChange={(v) => updateItem(k, { bundle: item.bundle!.map((x, y) => (y === bi ? { ...x, count: v } : x)) })} label="Equipment count" />
                                    </div>
                                  ))}
                                  <Button size="sm" variant="outline" className="self-start" onClick={() => updateItem(k, { bundle: [...item.bundle!, { serviceId: services.find((x) => !x.isBundle)!.id, count: 1 }] })}>
                                    <Plus /> Add category
                                  </Button>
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
                                        {s.sizes.map((x) => <option key={x}>{x}</option>)}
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
                        <Select id="city" value={draft.city} onChange={(e) => {
                          const c = CITIES.find((x) => x.name === e.target.value)!
                          set({ city: c.name, locality: c.localities[0].name, lat: c.localities[0].lat, lng: c.localities[0].lng })
                        }}>
                          {CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
                        </Select>
                      </Field>
                      <Field label="Locality" htmlFor="loc">
                        <Select id="loc" value={draft.locality} onChange={(e) => {
                          const l = city.localities.find((x) => x.name === e.target.value)!
                          set({ locality: l.name, lat: l.lat, lng: l.lng })
                        }}>
                          {city.localities.map((l) => <option key={l.name}>{l.name}</option>)}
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
                        const n = availability(draft.date, s.id)
                        const past = slotStart(draft.date, s.id) < Date.now()
                        return (
                          <button key={s.id} type="button" role="radio" aria-checked={draft.slot === s.id} disabled={past} onClick={() => set({ slot: s.id })} className={cn('flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition disabled:opacity-40', draft.slot === s.id ? 'ring-brand' : 'border-border hover:border-primary/40')}>
                            <span className="text-sm font-semibold">{s.label}</span>
                            <span className={cn('text-xs', past ? 'text-muted-foreground' : n ? 'text-success' : 'text-destructive')}>{past ? 'Slot passed' : n ? `${n} vendor${n > 1 ? 's' : ''} available` : 'No vendor in range, you can still book'}</span>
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
                    <Field label="Contact name" htmlFor="cn" error={errors.contactName}>
                      <Input id="cn" value={draft.contactName} aria-invalid={!!errors.contactName} onChange={(e) => set({ contactName: e.target.value })} />
                    </Field>
                    <Field label="Mobile number" htmlFor="cp" error={errors.contactPhone}>
                      <Input id="cp" inputMode="numeric" maxLength={10} value={draft.contactPhone} aria-invalid={!!errors.contactPhone} onChange={(e) => set({ contactPhone: e.target.value.replace(/\D/g, '') })} placeholder="98480 12345" />
                    </Field>
                    <Field label="GSTIN (optional)" htmlFor="gst" error={errors.gst} hint="Add it to claim input tax credit on the invoice.">
                      <Input id="gst" value={draft.gst} aria-invalid={!!errors.gst} onChange={(e) => set({ gst: e.target.value.toUpperCase() })} maxLength={15} />
                    </Field>
                    <Field label="Notes for the vendor (optional)" htmlFor="nt" className="sm:col-span-2">
                      <Textarea id="nt" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Access instructions, gate pass, plant room location" />
                    </Field>
                  </div>
                </Card>
              )}

              {step === 4 && (
                <Card>
                  <CardHeader title="Review and pay" description={data.settings.paymentFlow === 'A' ? 'Payment is captured now and held until the job is complete.' : 'No payment now. You pay the vendor after the job.'} />
                  <div className="flex flex-col gap-5 p-5">
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div><dt className="text-muted-foreground">Sector</dt><dd className="font-medium">{sector?.name}</dd></div>
                      <div><dt className="text-muted-foreground">Site</dt><dd className="font-medium">{draft.address}, {draft.locality}, {draft.city}</dd></div>
                      <div><dt className="text-muted-foreground">Slot</dt><dd className="font-medium">{fmtDate(draft.date)} · {SLOTS[draft.slot].label}</dd></div>
                      <div><dt className="text-muted-foreground">Contact</dt><dd className="font-medium">{draft.contactName} · {draft.contactPhone}</dd></div>
                    </dl>
                    {!customer ? (
                      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4">
                        <p className="text-sm font-medium">Sign in as a customer to confirm this booking.</p>
                        <Select aria-label="Customer account" defaultValue="" onChange={(e) => setSession({ role: 'customer', customerId: e.target.value })}>
                          <option value="" disabled>Choose a demo customer…</option>
                          {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.city}</option>)}
                        </Select>
                      </div>
                    ) : data.settings.paymentFlow === 'A' ? (
                      <div className="flex flex-col gap-2">
                        <span className="text-sm font-medium">Payment method</span>
                        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Payment method">
                          {[{ id: 'UPI', icon: Smartphone }, { id: 'Card', icon: CreditCard }, { id: 'Net banking', icon: Landmark }].map((m) => (
                            <button key={m.id} type="button" role="radio" aria-checked={method === m.id} onClick={() => setMethod(m.id)} className={cn('flex items-center gap-2 rounded-xl border p-3 text-sm font-medium transition', method === m.id ? 'ring-brand' : 'border-border hover:border-primary/40')}>
                              <m.icon className="size-4 text-primary" /> {m.id}
                            </button>
                          ))}
                        </div>
                        {data.settings.paymentFailure && <p className="text-xs text-warning">Demo: payment failure simulation is on.</p>}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-xl bg-secondary p-3 text-sm"><Wallet className="size-4 text-primary" /> Pay the vendor after the service is complete (Option B).</div>
                    )}
                  </div>
                </Card>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="outline" onClick={() => go(step - 1)} disabled={step === 0}>
              <ArrowLeft /> Back
            </Button>
            {step < 4 ? (
              <Button onClick={() => go(step + 1)}>
                Continue <ArrowRight />
              </Button>
            ) : (
              <Button size="lg" onClick={pay} loading={paying} disabled={!customer}>
                {data.settings.paymentFlow === 'A' ? `Pay ${inr(price.total)}` : 'Confirm booking'}
              </Button>
            )}
          </div>
        </div>

        <Card className="lg:sticky lg:top-24">
          <CardHeader title="Price summary" description={sector ? sector.name : 'Pick a sector to start'} />
          <div className="p-5">
            {draft.items.length ? <PriceBreakdown price={price} gstPct={data.settings.gst} animated /> : <p className="text-sm text-muted-foreground">Add services to see the price with GST.</p>}
          </div>
        </Card>
      </div>
    </div>
  )
}

function Stepper({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center rounded-xl border border-input bg-card">
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(0, value - 1))} className="p-2.5 text-muted-foreground hover:text-foreground"><Minus className="size-4" /></button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">{value}</span>
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(value + 1)} className="p-2.5 text-muted-foreground hover:text-foreground"><Plus className="size-4" /></button>
    </div>
  )
}
