'use client'

import { motion } from 'framer-motion'
import { ArrowRight, CalendarClock, MapPin, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { SLOTS } from '@/lib/config'
import { useApi, useMe } from '@/lib/hooks'
import type { CustomerBookingRow } from '@/lib/types'
import { fmtDate, inr } from '@/lib/utils'
import { Badge, ButtonLink, Card, EmptyState, PageHeader, stagger, Tabs } from './kit'
import { LoadError, Loading } from './shell'
import { StatusBadge } from './status'

const DONE = ['completed', 'invoiced', 'cancelled', 'expired']

export function CustomerBookings() {
  const { me } = useMe()
  const q = useApi<CustomerBookingRow[]>('/bookings', 10_000)
  const [tab, setTab] = useState<'active' | 'past' | 'all'>('active')
  if (q.error) return <LoadError message={q.error.message} />
  if (!q.data) return <Loading />
  const mine = q.data
  const active = mine.filter((b) => !DONE.includes(b.status))
  const past = mine.filter((b) => DONE.includes(b.status))
  const list = tab === 'active' ? active : tab === 'past' ? past : mine
  const needsAction = mine.filter((b) => ['price_pending', 'unpaid', 'awaiting_vendor'].includes(b.status) || (b.status === 'invoiced' && !b.rating))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={me?.name} title="My bookings" description="Track live jobs, approve price changes, download invoices and rate completed work." action={<ButtonLink href="/book" data-tour="new-booking"><Plus /> New booking</ButtonLink>} />
      {needsAction.length > 0 && (
        <Card brand className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm"><span className="font-semibold">{needsAction.length} booking{needsAction.length > 1 ? 's need' : ' needs'} your attention</span> <span className="text-muted-foreground">· payments, approvals or feedback</span></p>
          <Link href={`/my-bookings/detail?id=${needsAction[0].number}`} className="inline-flex items-center text-sm font-semibold text-primary">Open {needsAction[0].number}</Link>
        </Card>
      )}
      <div data-tour="booking-tabs" className="max-w-full self-start"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'active', label: 'Active', count: active.length }, { id: 'past', label: 'Past', count: past.length }, { id: 'all', label: 'All', count: mine.length }]} /></div>
      {list.length === 0 ? (
        <Card><EmptyState title={tab === 'active' ? 'No active bookings' : 'No bookings here'} description="Book a service and it will appear here with live status." action={<ButtonLink href="/book">Book a service</ButtonLink>} /></Card>
      ) : (
        <motion.ul variants={stagger.container} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2">
          {list.map((b) => (
            <motion.li key={b.number} variants={stagger.item}>
              <Link href={`/my-bookings/detail?id=${b.number}`} className="block rounded-2xl">
                <Card className="flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-muted-foreground">{b.number}</span>
                      <span className="font-semibold">{b.title}</span>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5"><CalendarClock className="size-4" /> {fmtDate(b.date)} · {SLOTS[b.slot].label}</span>
                    <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {b.locality}, {b.city}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                    <span className="text-muted-foreground">{b.vendorName ?? (DONE.includes(b.status) || b.status === 'unpaid' ? '' : 'Finding a vendor')}</span>
                    <span className="flex items-center gap-2 font-semibold">
                      {b.status === 'price_pending' && <Badge tone="warning">Approve price</Badge>}
                      {b.status === 'invoiced' && !b.rating && <Badge tone="info">Rate</Badge>}
                      {inr(b.total)} <ArrowRight className="size-4 text-primary" />
                    </span>
                  </div>
                </Card>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  )
}
