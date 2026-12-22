'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '@/components/providers'
import { api, ApiError } from './api'
import type { City, Me, PublicSettings, Sector, Service } from './types'

/** Reads from the API. The path is also the cache key. */
export const useApi = <T,>(path: string | null, every?: number) =>
  useQuery<T, ApiError>({ queryKey: [path], queryFn: () => api.get<T>(path!), enabled: !!path, refetchInterval: every })

export function useMe() {
  const q = useQuery<Me | null, ApiError>({
    queryKey: ['/auth/me'], staleTime: 60_000,
    queryFn: () => api.get<Me>('/auth/me').catch((e) => { if (e instanceof ApiError && e.status === 401) return null; throw e }),
  })
  return { me: q.data ?? null, loading: q.isPending, error: q.error }
}
const fixed = { staleTime: 5 * 60_000 }
export const useSectors = () => useQuery<Sector[]>({ queryKey: ['/sectors'], queryFn: () => api.get('/sectors'), ...fixed }).data
export const useCities = () => useQuery<City[]>({ queryKey: ['/cities'], queryFn: () => api.get('/cities'), ...fixed }).data
export const usePublicSettings = () => useQuery<PublicSettings>({ queryKey: ['/settings/public'], queryFn: () => api.get('/settings/public'), ...fixed }).data
export const useSectorServices = (id: string) => useQuery<Service[]>({ queryKey: [`/sectors/${id}/services`], queryFn: () => api.get(`/sectors/${id}/services`), enabled: !!id, ...fixed }).data

/** Runs a change: blocks double taps, shows the result, and refreshes what is on screen. */
export function useAct() {
  const toast = useToast()
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [fields, setFields] = useState<Record<string, string>>({})
  // `sending` blocks everything; while the screen refreshes, only the same button stays blocked.
  const lock = useRef<{ key: string; sending: boolean } | null>(null)
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>, done?: string): Promise<{ ok: true; data: T } | { ok: false; error: ApiError }> => {
    if (lock.current && (lock.current.sending || lock.current.key === key)) return { ok: false, error: new ApiError(0, 'busy', '') }
    const mine = { key, sending: true }
    lock.current = mine
    setBusy(key)
    setFields({})
    const release = () => { if (lock.current === mine) { lock.current = null; setBusy(null) } }
    try {
      const data = await fn()
      mine.sending = false
      if (done) toast(done)
      // Refresh behind the result, so a dialog closes at once and never closes one opened after it.
      void qc.invalidateQueries().finally(release)
      return { ok: true, data }
    } catch (e) {
      const error = e instanceof ApiError ? e : new ApiError(0, 'error', 'Something went wrong. Please try again.')
      setFields(error.fields)
      if (error.code !== 'otp_required') toast(error.message, 'error')
      if (error.status === 401 || error.status === 409) void qc.invalidateQueries()
      release()
      return { ok: false, error }
    }
  }, [toast, qc])
  return { run, busy, fields }
}
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return now
}
