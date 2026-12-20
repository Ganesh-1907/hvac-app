'use client'

import { motion } from 'framer-motion'
import { ArrowRight, BadgeCheck, CalendarClock, MapPin, ReceiptText, ShieldCheck, Timer } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { CITIES } from '@/lib/config'
import { useStore } from '@/lib/store'
import { inr } from '@/lib/utils'
import { rateFor } from '@/lib/pricing'
import { Badge, ButtonLink, Card, stagger } from './kit'
import { SectorIcon } from './sector-icon'

export function Landing() {
  const { data } = useStore()
  const approved = data.vendors.filter((v) => v.status === 'approved' && v.active).length
  const enabled = data.settings.enabledSectors
  const fromPrice = (sectorId: string) => {
    const list = data.services.filter((s) => s.active && s.sectors.includes(sectorId) && s.unit !== 'per sq ft' && s.unit !== 'per TR')
    return list.length ? Math.min(...list.map((s) => rateFor(s, sectorId))) : 0
  }

  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b border-border">
        <div className="grid-pattern absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:grid-cols-2 md:px-6 md:py-20">
          <motion.div variants={stagger.container} initial="hidden" animate="show" className="flex flex-col justify-center gap-6">
            <motion.div variants={stagger.item}>
              <Badge tone="primary" dot>
                Phase 1 · {CITIES.map((c) => c.name).join(', ')}
              </Badge>
            </motion.div>
            <motion.h1 variants={stagger.item} className="text-balance text-4xl font-extrabold leading-tight md:text-5xl lg:text-6xl">
              HVAC maintenance for facilities that <span className="text-brand">cannot afford downtime</span>
            </motion.h1>
            <motion.p variants={stagger.item} className="max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
              Book chiller PMs, AHU servicing, cooling tower cleaning and AMCs from verified vendors near your site. Transparent per-unit pricing, live job tracking and GST invoices.
            </motion.p>
            <motion.div variants={stagger.item} className="flex flex-wrap gap-3">
              <ButtonLink href="/book" size="lg">
                Book a service <ArrowRight />
              </ButtonLink>
              <ButtonLink href="/vendor/register" size="lg" variant="outline">
                Become a vendor
              </ButtonLink>
            </motion.div>
            <motion.ul variants={stagger.item} className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><BadgeCheck className="size-4 text-success" /> {approved} GST-verified vendors</li>
              <li className="flex items-center gap-2"><Timer className="size-4 text-primary" /> Vendor confirms in {data.settings.acceptWindow} min</li>
              <li className="flex items-center gap-2"><ReceiptText className="size-4 text-primary" /> {data.settings.gst}% GST invoice</li>
            </motion.ul>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="relative">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border shadow-2xl">
              <Image src="/images/hero-plant.png" alt="Technician inspecting a chiller in a rooftop plant room" fill priority className="object-cover" sizes="(min-width: 768px) 50vw, 100vw" />
            </div>
            <Card className="glass absolute -bottom-6 left-4 flex items-center gap-3 p-3 md:-left-6">
              <span className="flex size-10 items-center justify-center rounded-xl bg-success/12 text-success"><ShieldCheck className="size-5" /></span>
              <div className="flex flex-col">
                <span className="text-sm font-semibold">Chiller PM · 320 TR</span>
                <span className="text-xs text-muted-foreground">Technician on the way · HITEC City</span>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-16 md:px-6">
        <div className="flex flex-col gap-2">
          <h2 className="text-balance text-3xl font-bold">Choose your sector</h2>
          <p className="max-w-2xl text-pretty text-muted-foreground">Each sector shows only the services that apply to it. Some areas are excluded from Phase 1 for safety and compliance reasons.</p>
        </div>
        <motion.div variants={stagger.container} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.sectors.map((s) => {
            const on = enabled.includes(s.id)
            const card = (
              <Card className={`group flex h-full flex-col gap-4 p-5 transition ${on ? 'hover:-translate-y-1 hover:shadow-xl' : 'opacity-60'}`}>
                <div className="flex items-center justify-between">
                  <span className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-primary transition group-hover:bg-brand group-hover:text-primary-foreground">
                    <SectorIcon name={s.icon} className="size-5" />
                  </span>
                  {!on ? <Badge>Coming soon</Badge> : s.exclusion ? <Badge tone="warning">Limited scope</Badge> : null}
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{s.description}</p>
                </div>
                <div className="mt-auto flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{on ? `From ${inr(fromPrice(s.id))}` : 'Not yet open'}</span>
                  {on && <ArrowRight className="size-4 text-primary transition group-hover:translate-x-1" />}
                </div>
              </Card>
            )
            return (
              <motion.div key={s.id} variants={stagger.item}>
                {on ? <Link href={`/book?sector=${s.id}`} className="block h-full rounded-2xl">{card}</Link> : card}
              </motion.div>
            )
          })}
        </motion.div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-16 md:grid-cols-3 md:px-6">
          {[
            { icon: CalendarClock, title: 'Book in minutes', body: 'Pick sector, services and quantities. See the full price with GST before you pay.' },
            { icon: MapPin, title: 'Matched to the nearest vendor', body: `Ranked by distance, rating and acceptance within ${data.settings.radius} km. If a vendor does not respond, the job moves automatically.` },
            { icon: ReceiptText, title: 'Track and get invoiced', body: 'Follow the technician from assigned to completed, approve any price change, and download your GST invoice.' },
          ].map((f) => (
            <div key={f.title} className="flex flex-col gap-3">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><f.icon className="size-5" /></span>
              <h3 className="text-lg font-semibold">{f.title}</h3>
              <p className="text-pretty leading-relaxed text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-16 md:px-6">
        <Card className="bg-brand flex flex-col items-start justify-between gap-6 border-0 p-8 text-primary-foreground md:flex-row md:items-center md:p-10">
          <div className="flex flex-col gap-2">
            <h2 className="text-balance text-2xl font-bold md:text-3xl">Run an HVAC service company?</h2>
            <p className="max-w-xl text-pretty leading-relaxed opacity-90">Register with your GST and Aadhaar, set your sectors and radius, and receive ranked job offers with your team&apos;s calendar built in.</p>
          </div>
          <Link href="/vendor/register" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-card px-6 font-semibold text-foreground transition hover:brightness-95">
            Register as vendor <ArrowRight className="size-4" />
          </Link>
        </Card>
      </section>
    </div>
  )
}
