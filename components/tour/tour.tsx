'use client'

import { useQueryClient } from '@tanstack/react-query'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { useApi, useMe } from '@/lib/hooks'
import type { Me, Vendor } from '@/lib/types'
import { hasCookie, setCookie } from '@/lib/utils'
import { Button } from '../kit'
import { type TourId, TOURS } from './steps'

const Ctx = createContext<{ start: () => void; id: TourId }>({ start: () => {}, id: 'visitor' })
export const useTour = () => useContext(Ctx)
const HOME: Record<TourId, string> = { visitor: '/', customer: '/my-bookings', 'vendor-application': '/vendor/application', vendor: '/vendor', admin: '/admin' }

const visibleTarget = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((e) => e.getClientRects().length > 0)

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { me, loading } = useMe()
  const vendor = useApi<Vendor>(me?.role === 'vendor' ? '/vendor/profile' : null)
  const pathname = usePathname().replace(/(.)\/$/, '$1')
  const qc = useQueryClient()
  const [index, setIndex] = useState<number | null>(null)
  const [offer, setOffer] = useState(false)
  const started = useRef<string | null>(null)
  const approved = vendor.data && ['approved', 'suspended'].includes(vendor.data.status)
  const id: TourId = !me ? 'visitor' : me.role === 'vendor' ? (approved ? 'vendor' : 'vendor-application') : me.role
  const ready = !loading && (me?.role !== 'vendor' || !!vendor.data)

  // Starts by itself once, and only on the role's home screen, so it never interrupts a booking.
  useEffect(() => {
    if (!ready || pathname !== HOME[id] || started.current === `${me?.userId}:${id}`) return
    const t = setTimeout(() => {
      started.current = `${me?.userId}:${id}`
      if (!me) { if (!hasCookie('hvac_tour=seen')) setOffer(true) }
      else if (!me.tours[id]) setIndex(0)
    }, 900)
    return () => clearTimeout(t)
  }, [ready, pathname, id, me])

  const finish = useCallback((state: 'done' | 'skipped') => {
    setIndex(null)
    setOffer(false)
    if (id === 'visitor') return setCookie('hvac_tour', 'seen')
    qc.setQueryData<Me | null>(['/auth/me'], (m) => (m ? { ...m, tours: { ...m.tours, [id]: state } } : m))
    api.patch('/auth/me/tours', { tour: id, state }).catch(() => {})
  }, [id, qc])
  const start = useCallback(() => { setOffer(false); setIndex(0) }, [])

  return (
    <Ctx.Provider value={{ start, id }}>
      {children}
      {offer && index === null && pathname === '/' && (
        <div role="region" aria-label="Quick guide" className="glass fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-2xl border border-border p-4 shadow-xl">
          <p className="min-w-40 flex-1 text-sm"><span className="font-semibold">New here?</span> See how it works in 3 quick steps.</p>
          <Button size="sm" variant="ghost" onClick={() => finish('skipped')}>Skip</Button>
          <Button size="sm" onClick={start}>Show me</Button>
        </div>
      )}
      {index !== null && <Overlay key={id} id={id} index={index} setIndex={setIndex} finish={finish} pathname={pathname} />}
    </Ctx.Provider>
  )
}

type Box = { top: number; left: number; width: number; height: number }
function Overlay({ id, index, setIndex, finish, pathname }: { id: TourId; index: number; setIndex: (n: number) => void; finish: (s: 'done' | 'skipped') => void; pathname: string }) {
  const steps = TOURS[id]
  const step = steps[index]
  const router = useRouter()
  const card = useRef<HTMLDivElement>(null)
  const dir = useRef(1)
  const [found, setFound] = useState<{ step: number; box: Box } | null>(null)
  const [height, setHeight] = useState(220)
  const shown = found?.step === index
  const box = shown ? found.box : null

  const move = useCallback((d: number) => {
    dir.current = d
    const n = index + d
    if (n >= steps.length) finish('done')
    else if (n >= 0) setIndex(n)
  }, [index, steps.length, finish, setIndex])

  useEffect(() => {
    if (pathname !== step.page) { router.push(step.page); return }
    let frame = 0, scrolled = false
    const began = Date.now()
    const track = () => {
      const el = visibleTarget(step.target)
      if (el) {
        if (!scrolled) { scrolled = true; el.scrollIntoView({ block: 'center', behavior: 'instant' }) }
        const r = el.getBoundingClientRect()
        const next = { top: r.top - 6, left: Math.max(4, r.left - 6), width: Math.min(r.width + 12, window.innerWidth - 8), height: r.height + 12 }
        setFound((f) => (f && f.step === index && Object.keys(next).every((k) => Math.abs(f.box[k as keyof Box] - next[k as keyof Box]) < 0.5) ? f : { step: index, box: next }))
      } else if (Date.now() - began > 4000) {
        // Not on this page: pass over it. Going back past the first step turns around.
        if (index === 0) dir.current = 1
        move(dir.current)
        return
      }
      frame = requestAnimationFrame(track)
    }
    frame = requestAnimationFrame(track)
    return () => cancelAnimationFrame(frame)
  }, [step, index, pathname, router, move])

  useLayoutEffect(() => {
    if (!shown || !card.current) return
    setHeight(card.current.offsetHeight)
    card.current.querySelector<HTMLElement>('[data-primary]')?.focus({ preventScroll: true })
  }, [shown, index])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish('skipped')
      if (e.key === 'ArrowRight') move(1)
      if (e.key === 'ArrowLeft') move(-1)
      if (e.key === 'Tab' && card.current) {
        const f = [...card.current.querySelectorAll<HTMLElement>('button:not([disabled])')]
        const i = f.indexOf(document.activeElement as HTMLElement)
        e.preventDefault()
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [finish, move])

  if (!box) return <div className="fixed inset-0 z-[70] bg-black/40" aria-hidden />
  const vh = window.innerHeight, vw = window.innerWidth, w = Math.min(360, vw - 24)
  const below = box.top + box.height + 12, above = box.top - height - 12
  // Below the button, else above it, else pinned to the bottom for very tall areas.
  const top = below + height <= vh - 8 ? below : above >= 8 ? above : vh - height - 12
  return (
    <div className="fixed inset-0 z-[70]">
      <div className="pointer-events-none absolute rounded-2xl ring-4 ring-accent transition-all duration-200" style={{ ...box, boxShadow: '0 0 0 9999px rgba(2,8,20,.62)' }} aria-hidden />
      <div ref={card} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" className="absolute flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl" style={{ top, width: w, left: Math.min(Math.max(12, box.left), vw - w - 12) }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Step {index + 1} of {steps.length}</span>
          <button type="button" onClick={() => finish('skipped')} className="rounded-lg px-2 py-1 text-sm font-medium text-muted-foreground hover:bg-muted">Skip</button>
        </div>
        <div id="tour-body" aria-live="polite" className="flex flex-col gap-1.5">
          <h2 id="tour-title" className="text-base font-semibold">{step.title}</h2>
          <p className="text-sm">{step.does}</p>
          <p className="text-sm text-muted-foreground"><span className="font-semibold text-primary">Then:</span> {step.next}</p>
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button size="sm" variant="outline" disabled={index === 0} onClick={() => move(-1)}>Back</Button>
          <Button size="sm" data-primary onClick={() => move(1)}>{index === steps.length - 1 ? 'Finish' : 'Next'}</Button>
        </div>
      </div>
    </div>
  )
}
