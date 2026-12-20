'use client'

import { motion } from 'framer-motion'
import { ArrowRight, CalendarClock, MapPin, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { bookingTitle, vendorName } from '@/lib/actions'
import { SLOTS } from '@/lib/config'
import { LIVE } from '@/lib/matching'
import { useStore } from '@/lib/store'
import { fmtDate, inr } from '@/lib/utils'
import { Badge, ButtonLink, Card, EmptyState, PageHeader, stagger, Tabs } from './kit'
import { StatusBadge } from './status'

export function CustomerBookings() {
  const { data, session } = useStore()
  const [tab, setTab] = useState<'active' | 'past' | 'all'>('active')
  const customer = data.customers.find((c) => c.id === session.customerId)
  const mine = data.bookings.filter((b) => b.customerId === session.customerId)
  const active = mine.filter((b) => LIVE.has(b.status))
  const past = mine.filter((b) => !LIVE.has(b.status))
  const list = tab === 'active' ? active : tab === 'past' ? past : mine
  const needsAction = mine.filter((b) => b.status === 'price_pending' || b.repair?.status === 'pending' || b.status === 'unpaid' || b.status === 'awaiting_vendor' || (['completed', 'invoiced'].includes(b.status) && !b.feedbackId))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={customer?.name} title="My bookings" description="Track live jobs, approve price changes, download invoices and rate completed work." action={<ButtonLink href="/book"><Plus /> New booking</ButtonLink>} />
      {needsAction.length > 0 && (
        <Card brand className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm"><span className="font-semibold">{needsAction.length} booking{needsAction.length > 1 ? 's need' : ' needs'} your attention</span> <span className="text-muted-foreground">· payments, approvals or feedback</span></p>
          <Link href={`/my-bookings/${needsAction[0].id}`} className="text-sm font-semibold text-primary">Open {needsAction[0].id}</Link>
        </Card>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'active', label: 'Active', count: active.length }, { id: 'past', label: 'Past', count: past.length }, { id: 'all', label: 'All', count: mine.length }]} className="self-start" />
      {list.length === 0 ? (
        <Card><EmptyState title={tab === 'active' ? 'No active bookings' : 'No bookings here'} description="Book a service and it will appear here with live status." action={<ButtonLink href="/book">Book a service</ButtonLink>} /></Card>
      ) : (
        <motion.ul variants={stagger.container} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2">
          {list.map((b) => (
            <motion.li key={b.id} variants={stagger.item}>
              <Link href={`/my-bookings/${b.id}`} className="block rounded-2xl">
                <Card className="flex flex-col gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-muted-foreground">{b.id}</span>
                      <span className="font-semibold">{bookingTitle(data, b)}</span>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5"><CalendarClock className="size-4" /> {fmtDate(b.date)} · {SLOTS[b.slot].label}</span>
                    <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {b.locality}, {b.city}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
                    <span className="text-muted-foreground">{b.vendorId && b.status !== 'offered' ? vendorName(data, b.vendorId) : 'Matching vendor'}</span>
                    <span className="flex items-center gap-2 font-semibold">
                      {b.status === 'price_pending' && <Badge tone="warning">Approve price</Badge>}
                      {['completed', 'invoiced'].includes(b.status) && !b.feedbackId && <Badge tone="info">Rate</Badge>}
                      {inr(b.price.total)} <ArrowRight className="size-4 text-primary" />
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
