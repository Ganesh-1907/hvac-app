'use client'

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState } from 'react'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { NativeApp } from './native-app'
import { TourProvider } from './tour/tour'

type Kind = 'success' | 'error' | 'info'
const ToastContext = createContext<(title: string, kind?: Kind) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => {
    // A login can end while a page is open. Asking who is signed in again sends the person to the sign-in page.
    const c: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (e) => { if (e instanceof ApiError && e.status === 401) void c.invalidateQueries({ queryKey: ['/auth/me'] }) } }),
    defaultOptions: { queries: { staleTime: 5_000, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } },
    })
    return c
  })
  const [toasts, setToasts] = useState<{ id: number; title: string; kind: Kind }[]>([])
  const dismiss = useCallback((id: number) => setToasts((x) => x.filter((t) => t.id !== id)), [])
  const toast = useCallback((title: string, kind: Kind = 'success') => {
    if (!title) return
    const id = Date.now() + Math.random()
    setToasts((x) => [...x.filter((t) => t.title !== title).slice(-2), { id, title, kind }])
    setTimeout(() => dismiss(id), kind === 'error' ? 8000 : 4500)
  }, [dismiss])
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={client}>
        <ToastContext.Provider value={toast}>
          <NativeApp />
          <TourProvider>{children}</TourProvider>
          <div className="no-print pointer-events-none fixed right-4 top-[calc(5rem+env(safe-area-inset-top))] z-[80] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
            <AnimatePresence>
              {toasts.map((t) => {
                const Icon = t.kind === 'error' ? AlertCircle : t.kind === 'info' ? Info : CheckCircle2
                return (
                  <motion.div key={t.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} role={t.kind === 'error' ? 'alert' : 'status'} className="glass pointer-events-auto flex items-start gap-3 rounded-2xl border border-border p-3 shadow-xl">
                    <Icon className={cn('mt-0.5 size-5 shrink-0', t.kind === 'error' ? 'text-destructive' : t.kind === 'info' ? 'text-primary-2' : 'text-success')} />
                    <span className="min-w-0 flex-1 text-pretty text-sm font-medium">{t.title}</span>
                    <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="-m-2 flex shrink-0 items-center justify-center rounded-md p-1 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        </ToastContext.Provider>
      </QueryClientProvider>
    </MotionConfig>
  )
}
