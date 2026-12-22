'use client'

import { ArrowDown, CircleHelp } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { useMe } from '@/lib/hooks'
import type { Role } from '@/lib/types'
import { Button, Card, PageHeader, Tabs } from './kit'
import { useTour } from './tour/tour'

type Stop = { title: string; body: string; href?: string; who?: string }
const MAP: Record<Role, Stop[]> = {
  customer: [
    { title: '1. Book a service', body: 'Choose sector, services, site, date and slot. The price with GST updates as you go.', href: '/book' },
    { title: '2. Sign in and pay', body: 'New customers verify their email with a code. Payment holds your slot.', href: '/book' },
    { title: '3. We find a vendor', body: 'The nearest suitable vendor is asked first. If they do not answer in time, the next one is asked.', who: 'Automatic' },
    { title: '4. Track the job', body: 'See the technician assigned, on the way and working.', href: '/my-bookings' },
    { title: '5. Approve any price change', body: 'If the site differs from your booking, the vendor can propose a new price once. Nothing changes without your approval.', href: '/my-bookings' },
    { title: '6. Invoice and rating', body: 'Download your GST invoice and rate the work.', href: '/my-bookings' },
  ],
  vendor: [
    { title: '1. Apply', body: 'Create a vendor account, upload GST and Aadhaar, and choose your services and radius.', href: '/vendor/application' },
    { title: '2. Get approved', body: 'Our team checks your details and emails you.', who: 'Platform team' },
    { title: '3. Add technicians', body: 'Orders reach you only when a technician is free.', href: '/vendor/team' },
    { title: '4. Accept the order', body: 'Answer before the countdown ends, then choose a technician before the second one ends.', href: '/vendor/orders' },
    { title: '5. Do the job', body: 'Mark on the way and started. Propose a price change or repair if needed. Tick the checklist to complete.', href: '/vendor/orders' },
    { title: '6. Get paid', body: 'See each invoice, the commission and your payout.', href: '/vendor/commission' },
  ],
  admin: [
    { title: '1. Set up', body: 'Check prices, cities, commission and timers.', href: '/admin/settings' },
    { title: '2. Approve vendors', body: 'Review documents and tick the 5 checks.', href: '/admin/vendor-requests' },
    { title: '3. Watch bookings', body: 'Matching is automatic. Step in when a booking is marked as needing attention.', href: '/admin/bookings' },
    { title: '4. Pay vendors', body: 'Record each payout with its bank reference.', href: '/admin/finance' },
    { title: '5. Review results', body: 'Turnover, city coverage, vendor ranking and customers.', href: '/admin/reports' },
  ],
}
export function HelpMap() {
  const { me } = useMe()
  const { start } = useTour()
  const [picked, setPicked] = useState<'customer' | 'vendor' | null>(null)
  const role = picked ?? me?.role ?? 'customer'
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title="How it works" description="The whole journey, step by step. Tap a step to open that screen." action={<Button variant="outline" onClick={start}><CircleHelp /> Show me on screen</Button>} />
      {me?.role !== 'admin' && <Tabs value={role as 'customer' | 'vendor'} onChange={setPicked} tabs={[{ id: 'customer', label: 'For customers' }, { id: 'vendor', label: 'For vendors' }]} className="self-start" />}
      <ol className="flex flex-col items-stretch">
        {MAP[role].map((s, i) => {
          const body = <Card className="flex flex-col gap-1 p-4 transition hover:shadow-lg"><span className="font-semibold">{s.title}</span><span className="text-sm text-muted-foreground">{s.body}</span>{s.who && <span className="text-xs font-medium text-primary">{s.who}</span>}</Card>
          return (
            <li key={s.title} className="flex flex-col">
              {i > 0 && <ArrowDown className="mx-auto my-1.5 size-5 text-primary" aria-hidden />}
              {s.href ? <Link href={s.href} className="rounded-2xl">{body}</Link> : body}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
