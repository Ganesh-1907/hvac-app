'use client'

import { motion } from 'framer-motion'
import { Check, Circle, Info } from 'lucide-react'
import { PRICE_NOTE } from '@/lib/config'
import type { Booking, BookingStatus, LogEntry, Price } from '@/lib/types'
import { cn, fmtDateTime, inr } from '@/lib/utils'
import { AnimatedNumber, Badge, type Tone } from './kit'

export const STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  unpaid: { label: 'Unpaid', tone: 'warning' },
  new: { label: 'New', tone: 'info' },
  offered: { label: 'Offered', tone: 'accent' },
  accepted: { label: 'Accepted', tone: 'primary' },
  assigned: { label: 'Assigned', tone: 'primary' },
  on_the_way: { label: 'On the way', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'info' },
  price_pending: { label: 'Price approval pending', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  invoiced: { label: 'Invoiced', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  expired: { label: 'Expired', tone: 'neutral' },
  awaiting_vendor: { label: 'Awaiting vendor', tone: 'danger' },
}

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const s = STATUS[status]
  return (
    <Badge tone={s.tone} dot className={className}>
      {s.label}
    </Badge>
  )
}

export const VENDOR_STATUS: Record<string, Tone> = { pending: 'warning', approved: 'success', rejected: 'danger', suspended: 'neutral' }

const STEPS = ['Booked', 'Finding vendor', 'Vendor accepted', 'Technician assigned', 'On the way', 'In progress', 'Completed', 'Invoiced']
const STEP_INDEX: Record<BookingStatus, number> = { unpaid: 0, new: 1, offered: 1, awaiting_vendor: 1, accepted: 2, assigned: 3, on_the_way: 4, in_progress: 5, price_pending: 5, completed: 6, invoiced: 7, cancelled: -1, expired: -1 }

export function Timeline({ booking, log }: { booking: Booking; log: LogEntry[] }) {
  const current = STEP_INDEX[booking.status]
  const ended = current === -1
  const reached = ended ? Math.max(0, ...log.map((l) => (l.to ? STEP_INDEX[l.to as BookingStatus] ?? 0 : 0))) : current
  const at = (i: number) => {
    const map: Record<number, string[]> = { 0: ['booked'], 1: ['paid'], 2: ['accepted'], 3: ['assigned'], 4: ['on the way'], 5: ['started'], 6: ['completed'], 7: ['invoiced'] }
    const e = [...log].reverse().find((l) => map[i].includes(l.action))
    return e?.at
  }
  const reassigned = log.filter((l) => l.action === 'expired' || l.action === 'declined').length
  return (
    <ol className="flex flex-col" aria-label="Booking progress">
      {STEPS.map((label, i) => {
        const done = i < reached || (i === reached && (booking.status === 'invoiced' || i === 0))
        const active = !ended && i === current && !done
        const t = at(i)
        let sub = t ? fmtDateTime(t) : ''
        if (i === 1 && booking.status === 'awaiting_vendor') sub = 'No vendor available in range yet'
        else if (i === 1 && reassigned && i <= reached) sub = `${sub}${sub ? ' · ' : ''}Shifted ${reassigned} time${reassigned > 1 ? 's' : ''}`
        if (i === 1 && active && reassigned) label = 'Finding another vendor'
        if (i === 5 && booking.status === 'price_pending') sub = 'Waiting for your approval of the adjusted price'
        return (
          <motion.li key={label} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="relative flex gap-3 pb-5 last:pb-0">
            {i < STEPS.length - 1 && <span className={cn('absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-0.5', i < reached ? 'bg-primary' : 'bg-border')} aria-hidden />}
            <span className={cn('relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2', done ? 'border-primary bg-primary text-primary-foreground' : active ? 'border-primary bg-card text-primary' : 'border-border bg-card text-muted-foreground')}>
              {done ? <Check className="size-3.5" /> : active ? <motion.span className="size-2 rounded-full bg-primary" animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} /> : <Circle className="size-2" />}
            </span>
            <div className="flex flex-col">
              <span className={cn('text-sm font-medium', !done && !active && 'text-muted-foreground')}>{label}</span>
              {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
            </div>
          </motion.li>
        )
      })}
      {ended && (
        <li className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
          {booking.status === 'cancelled' ? 'This booking was cancelled.' : 'This booking expired before payment.'}
        </li>
      )}
    </ol>
  )
}

export function CountdownRing({ deadline, total, now, size = 56 }: { deadline: number; total: number; now: number; size?: number }) {
  const left = Math.max(0, deadline - now)
  const ratio = total ? left / total : 0
  const r = size / 2 - 4
  const c = 2 * Math.PI * r
  const mm = Math.floor(left / 60000)
  const ss = Math.floor((left % 60000) / 1000)
  const color = ratio > 0.5 ? 'var(--success)' : ratio > 0.2 ? 'var(--warning)' : 'var(--destructive)'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="timer" aria-label={`${mm} minutes ${ss} seconds left`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--border)" strokeWidth={4} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-semibold tabular-nums">
        {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
      </span>
    </div>
  )
}

export function PriceBreakdown({ price, gstPct, animated, showNote = true, className }: { price: Price; gstPct: number; animated?: boolean; showNote?: boolean; className?: string }) {
  const money = (n: number) => (animated ? <AnimatedNumber value={n} format={inr} /> : inr(n))
  return (
    <div className={cn('flex flex-col gap-3 text-sm', className)}>
      <ul className="flex flex-col gap-2">
        {price.lines.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-3">
            <span className="flex flex-col">
              <span>{l.label}</span>
              {l.unit !== 'adjustment' && l.unit !== 'fee' && l.unit !== 'quote' && (
                <span className="text-xs text-muted-foreground">
                  {l.qty.toLocaleString('en-IN')} × {inr(l.rate)} {l.unit}
                </span>
              )}
            </span>
            <span className="tabular-nums">{inr(l.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1.5 border-t border-border pt-3">
        <div className="flex justify-between text-muted-foreground">
          <span>Base price</span>
          <span className="tabular-nums">{money(price.base)}</span>
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>GST ({gstPct}%)</span>
          <span className="tabular-nums">{money(price.gst)}</span>
        </div>
        <div className="flex items-baseline justify-between text-base font-semibold">
          <span>Total</span>
          <span className="font-heading text-xl tabular-nums">{money(price.total)}</span>
        </div>
      </div>
      {showNote && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0" /> {PRICE_NOTE}
        </p>
      )}
    </div>
  )
}

export function LogList({ entries, empty = 'No activity yet.' }: { entries: LogEntry[]; empty?: string }) {
  if (!entries.length) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
  return (
    <ol className="flex flex-col gap-3">
      {entries.map((e) => (
        <li key={e.id} className="flex gap-3 text-sm">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          <div className="flex min-w-0 flex-col">
            <span>
              <span className="font-medium capitalize">{e.action}</span>
              {e.from && e.to && (
                <span className="text-muted-foreground">
                  {' '}
                  · {STATUS[e.from as BookingStatus]?.label ?? e.from} → {STATUS[e.to as BookingStatus]?.label ?? e.to}
                </span>
              )}
            </span>
            {e.note && <span className="text-pretty text-muted-foreground">{e.note}</span>}
            <span className="text-xs text-muted-foreground">
              {fmtDateTime(e.at)} · {e.actor}
            </span>
          </div>
        </li>
      ))}
    </ol>
  )
}
