'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { tick } from './actions'
import { SESSION_KEY, STORAGE_KEY } from './config'
import { acceptDeadline, assignDeadline } from './matching'
import { createSeed } from './seed'
import type { Ctx, Data, Result, Session } from './types'
import { uid } from './utils'

export type Toast = { id: string; title: string; body?: string; kind: 'success' | 'error' | 'info' }

type StoreValue = {
  data: Data
  ready: boolean
  session: Session
  setSession: (s: Session) => void
  act: (fn: (d: Data, ctx: Ctx) => Result | void, opts?: { silent?: boolean }) => Result
  toast: (title: string, kind?: Toast['kind'], body?: string) => void
  toasts: Toast[]
  dismiss: (id: string) => void
  replaceData: (d: Data) => void
  actor: string
}

const StoreContext = createContext<StoreValue | null>(null)

function needsTick(d: Data, now: number) {
  return d.bookings.some(
    (b) =>
      b.status === 'new' ||
      (b.status === 'offered' && now > acceptDeadline(d, b)) ||
      (b.status === 'accepted' && now > assignDeadline(d, b)) ||
      (b.status === 'unpaid' && !!b.unpaidUntil && now > b.unpaidUntil),
  )
}

export function DemoStore({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data | null>(null)
  const [session, setSessionState] = useState<Session>({ role: null })
  const [toasts, setToasts] = useState<Toast[]>([])
  const dataRef = useRef<Data | null>(null)
  const lastWritten = useRef<string>('')
  const seenNotifications = useRef<Set<string> | null>(null)
  const sessionRef = useRef(session)
  sessionRef.current = session

  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((title: string, kind: Toast['kind'] = 'success', body?: string) => {
    const id = uid('t')
    setToasts((t) => [...t.slice(-3), { id, title, kind, body }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])

  const commit = useCallback((next: Data) => {
    dataRef.current = next
    setData(next)
    const json = JSON.stringify(next)
    if (json !== lastWritten.current) {
      lastWritten.current = json
      try {
        localStorage.setItem(STORAGE_KEY, json)
      } catch {}
    }
  }, [])

  useEffect(() => {
    let initial: Data | null = null
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Data
        if (parsed?.version === 2 && Array.isArray(parsed.bookings)) {
          initial = parsed
          lastWritten.current = saved
        }
      }
      const s = localStorage.getItem(SESSION_KEY)
      if (s) setSessionState(JSON.parse(s))
    } catch {}
    if (!initial) initial = createSeed()
    commit(initial)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue || e.newValue === lastWritten.current) return
      try {
        const parsed = JSON.parse(e.newValue) as Data
        lastWritten.current = e.newValue
        dataRef.current = parsed
        setData(parsed)
      } catch {}
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [commit])

  const actor = useMemo(() => {
    if (!data) return 'System'
    if (session.role === 'admin') return 'Super Admin'
    if (session.role === 'vendor') return `Vendor · ${data.vendors.find((v) => v.id === session.vendorId)?.name ?? 'Vendor'}`
    if (session.role === 'customer') return `Customer · ${data.customers.find((c) => c.id === session.customerId)?.name ?? 'Customer'}`
    return 'Guest'
  }, [data, session])
  const actorRef = useRef(actor)
  actorRef.current = actor

  const act = useCallback<StoreValue['act']>(
    (fn, opts) => {
      const current = dataRef.current
      if (!current) return { ok: false, message: 'Loading' }
      const draft = structuredClone(current)
      const res = fn(draft, { now: Date.now(), actor: actorRef.current }) ?? { ok: true }
      if (res.ok) commit(draft)
      if (!opts?.silent && res.message) toast(res.message, res.ok ? 'success' : 'error')
      return res
    },
    [commit, toast],
  )

  useEffect(() => {
    if (!data) return
    const id = setInterval(() => {
      const d = dataRef.current
      const now = Date.now()
      if (!d || !needsTick(d, now)) return
      const draft = structuredClone(d)
      if (tick(draft, { now, actor: 'System' })) commit(draft)
    }, 1000)
    return () => clearInterval(id)
  }, [data === null, commit]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!data) return
    if (!seenNotifications.current) {
      seenNotifications.current = new Set(data.notifications.map((n) => n.id))
      return
    }
    const s = sessionRef.current
    for (const n of data.notifications) {
      if (seenNotifications.current.has(n.id)) continue
      seenNotifications.current.add(n.id)
      const mine = n.role === s.role && (n.role === 'admin' || n.targetId === (n.role === 'vendor' ? s.vendorId : s.customerId))
      if (mine) toast(n.title, 'info', n.body)
    }
  }, [data, toast])

  const setSession = useCallback((s: Session) => {
    setSessionState(s)
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
  }, [])

  const value = useMemo<StoreValue | null>(
    () => (data ? { data, ready: true, session, setSession, act, toast, toasts, dismiss, replaceData: commit, actor } : null),
    [data, session, setSession, act, toast, toasts, dismiss, commit, actor],
  )

  if (!value) return <BootSkeleton />
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

function BootSkeleton() {
  return (
    <div className="flex min-h-screen flex-col gap-6 bg-background p-6" aria-busy="true" aria-label="Loading prototype data">
      <div className="h-12 w-full animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-2xl bg-muted" />
    </div>
  )
}

export function useStore() {
  const v = useContext(StoreContext)
  if (!v) throw new Error('useStore must be used within DemoStore')
  return v
}

export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}
