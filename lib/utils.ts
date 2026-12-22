import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { SLOTS } from './config'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

/** Paise to rupees. */
export const inr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`
export const inrShort = (paise: number) => {
  const r = paise / 100
  return r >= 1e7 ? `₹${+(r / 1e7).toFixed(1)}Cr` : r >= 1e5 ? `₹${+(r / 1e5).toFixed(1)}L` : r >= 1e3 ? `₹${+(r / 1e3).toFixed(1)}k` : `₹${Math.round(r)}`
}
/** What a person typed, in rupees, to paise. Undefined when it is not a valid amount. */
export const toPaise = (rupees: string) => (/^\d{1,9}(\.\d{1,2})?$/.test(rupees.trim()) ? Math.round(Number(rupees) * 100) : undefined)

// Everything is shown in Indian time, wherever the phone is.
const TZ = 'Asia/Kolkata'
export const today = (t: number | Date = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t)
export const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
export const slotStart = (date: string, slot: number) => Date.parse(`${date}T${String(SLOTS[slot].start).padStart(2, '0')}:00:00+05:30`)
export const fmtDate = (key: string) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
export const fmtDateTime = (t: string) => new Date(t).toLocaleString('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
export const timeAgo = (t: string, now = Date.now()) => {
  const s = Math.max(0, Math.round((now - Date.parse(t)) / 1000))
  return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : `${Math.floor(s / 86400)}d ago`
}

export const GST_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
export const PHONE_RE = /^[6-9]\d{9}$/
/** Only paths inside this site, so a crafted link cannot send people elsewhere after login. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])[^\\\s]*$/.test(next) ? next : null)
export const setCookie = (name: string, value: string) => { document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax` }
export const hasCookie = (pair: string) => document.cookie.split('; ').includes(pair)
