'use client'

import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Download, FlaskConical, Info, RotateCcw, Sparkles, Upload, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { generateBookings, updateSettings } from '@/lib/actions'
import { createSeed } from '@/lib/seed'
import { DemoStore, useStore } from '@/lib/store'
import type { Data, Role } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button, Dialog, Drawer, Select, Switch } from './kit'
import { ROLE_HOME, ROLE_LABEL } from './shell'

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <DemoStore>
        {children}
        <Toaster />
        <DemoTools />
      </DemoStore>
    </MotionConfig>
  )
}

function Toaster() {
  const { toasts, dismiss } = useStore()
  return (
    <div className="no-print pointer-events-none fixed right-4 top-20 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = t.kind === 'error' ? AlertCircle : t.kind === 'info' ? Info : CheckCircle2
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className="glass pointer-events-auto flex items-start gap-3 rounded-2xl border border-border p-3 shadow-xl"
              role={t.kind === 'error' ? 'alert' : 'status'}
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', t.kind === 'error' ? 'text-destructive' : t.kind === 'info' ? 'text-primary-2' : 'text-success')} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">{t.title}</span>
                {t.body && <span className="text-pretty text-xs text-muted-foreground">{t.body}</span>}
              </div>
              <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="rounded-md p-0.5 text-muted-foreground hover:bg-muted">
                <X className="size-4" />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

function DemoTools() {
  const { data, act, session, setSession, replaceData, toast } = useStore()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const s = data.settings

  const switchRole = (role: Role, id?: string) => {
    setSession(role === 'vendor' ? { role, vendorId: id ?? 'v-1' } : role === 'customer' ? { role, customerId: id ?? 'c-1' } : { role })
    toast(`Now viewing as ${ROLE_LABEL[role]}`, 'info')
    router.push(ROLE_HOME[role])
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="no-print fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-full border border-border bg-foreground px-3.5 py-2 text-xs font-semibold text-background shadow-lg transition hover:scale-105 lg:bottom-4"
      >
        <FlaskConical className="size-4" /> Demo tools
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Demo tools" description="Controls for presenting the prototype. Everything is saved in this browser." side="left">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Switch role quickly</h3>
            <div className="grid grid-cols-3 gap-2">
              {(['customer', 'vendor', 'admin'] as Role[]).map((r) => (
                <Button key={r} variant={session.role === r ? 'primary' : 'outline'} size="sm" onClick={() => switchRole(r)}>
                  {ROLE_LABEL[r]}
                </Button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">Act as vendor</span>
              <Select value={session.role === 'vendor' ? session.vendorId : ''} onChange={(e) => switchRole('vendor', e.target.value)}>
                <option value="" disabled>Choose a vendor…</option>
                {data.vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} · {v.city} · {v.status}
                    {!v.active ? ' (inactive)' : ''}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="text-muted-foreground">Act as customer</span>
              <Select value={session.role === 'customer' ? session.customerId : ''} onChange={(e) => switchRole('customer', e.target.value)}>
                <option value="" disabled>Choose a customer…</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.city}
                  </option>
                ))}
              </Select>
            </label>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Simulation</h3>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
              <div className="flex flex-col">
                <span className="text-sm font-medium">Fast-forward timers</span>
                <span className="text-xs text-muted-foreground">{s.fastForward ? 'Demo speed: 1 minute = 6 seconds' : 'Real minutes'}</span>
              </div>
              <Switch label="Fast-forward timers" checked={s.fastForward} onChange={(v) => act((d, c) => updateSettings(d, c, { fastForward: v }, 'Demo timers'))} />
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
              <div className="flex flex-col">
                <span className="text-sm font-medium">Simulate payment failure</span>
                <span className="text-xs text-muted-foreground">Next payments will be declined</span>
              </div>
              <Switch label="Simulate payment failure" checked={s.paymentFailure} onChange={(v) => act((d, c) => updateSettings(d, c, { paymentFailure: v }, 'Demo payments'))} />
            </div>
            <Button variant="outline" onClick={() => act((d, c) => generateBookings(d, c, 10))}>
              <Sparkles /> Generate 10 random bookings
            </Button>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Data</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `hvac-prototype-${new Date().toISOString().slice(0, 10)}.json`
                  a.click()
                  URL.revokeObjectURL(url)
                  toast('Exported demo data')
                }}
              >
                <Download /> Export JSON
              </Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()}>
                <Upload /> Import JSON
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="sr-only"
              aria-label="Import JSON file"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  const parsed = JSON.parse(await f.text()) as Data
                  if (parsed.version !== 2 || !Array.isArray(parsed.bookings) || !Array.isArray(parsed.vendors)) throw new Error()
                  replaceData(parsed)
                  toast('Imported demo data')
                } catch {
                  toast('That file is not a valid export from this prototype.', 'error')
                }
                e.target.value = ''
              }}
            />
            <Button variant="danger" onClick={() => setConfirmReset(true)}>
              <RotateCcw /> Reset demo data
            </Button>
          </section>
        </div>
      </Drawer>
      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        description="All bookings, registrations, feedback and settings changes will be replaced with fresh seed data."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmReset(false)}>Keep data</Button>
            <Button
              variant="danger"
              onClick={() => {
                replaceData(createSeed())
                localStorage.removeItem('hvac_platform_booking_draft_v1')
                setConfirmReset(false)
                setOpen(false)
                toast('Demo data reset')
              }}
            >
              Reset
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">Your current role stays the same.</p>
      </Dialog>
    </>
  )
}
