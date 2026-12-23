/** Every request to the backend goes through here. */
const BASE = process.env.NEXT_PUBLIC_API_URL ?? ''
export const IS_APP = process.env.NEXT_PUBLIC_APP === '1'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields: Record<string, string> = {}) { super(message) }
}
export type Tokens = { accessToken: string; refreshToken: string; expiresAt: string }
/** The website uses an httpOnly cookie. The mobile app keeps tokens in the phone's secure storage. */
export interface TokenStore { load(): Promise<Tokens | null>; save(t: Tokens | null): Promise<void> }
let store: TokenStore = { load: async () => (IS_APP ? (await import('./native')).secureStore.load() : null), save: async (t) => { if (IS_APP) await (await import('./native')).secureStore.save(t) } }
/** Tests use their own store. */
export const setTokenStore = (s: TokenStore) => { store = s }

let current: Promise<Tokens | null> | null = null
/** One at a time, including reading the store: a refresh token works only once, and a slow store could hand out an old one. */
const freshTokens = (rejected?: string) => (current ??= (async () => {
  const t = await store.load()
  if (!t || (t.accessToken !== rejected && new Date(t.expiresAt).getTime() - Date.now() > 30_000)) return t
  const res = await fetch(`${BASE}/api/auth/token/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Client': 'app' }, body: JSON.stringify({ refreshToken: t.refreshToken }) })
  const next = res.ok ? ((await res.json()) as Tokens) : null
  if (next || res.status === 401) await store.save(next)
  return next
})().finally(() => { current = null }))
/** `rejected` is a token the server just refused, so that one is never returned again. */
async function appToken(rejected?: string): Promise<string | null> {
  let t = await freshTokens(rejected)
  // This may have joined a check that did not know about the refusal.
  if (t && t.accessToken === rejected) t = await freshTokens(rejected)
  return t?.accessToken ?? null
}

async function send(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers)
  let token: string | null = null
  if (IS_APP) {
    headers.set('X-Client', 'app')
    token = await appToken().catch(() => null)
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  let res: Response
  try { res = await fetch(`${BASE}/api${path}`, { ...init, headers, credentials: IS_APP ? 'omit' : 'same-origin' }) }
  catch { throw new ApiError(0, 'offline', 'Could not connect. Check your internet and try again.') }
  if (IS_APP && retry && res.status === 401 && token && (await appToken(token).catch(() => null))) return send(path, init, false)
  if (res.ok) return res
  const e = await res.json().catch(() => null)
  throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? 'Something went wrong. Please try again.', e?.fields)
}
async function json<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = body instanceof FormData
  const res = await send(path, { method, body: form ? body : body === undefined ? undefined : JSON.stringify(body), headers: body === undefined || form ? {} : { 'Content-Type': 'application/json' } })
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}
export const api = {
  get: <T>(p: string) => json<T>(p),
  post: <T = unknown>(p: string, b: unknown = {}) => json<T>(p, 'POST', b),
  put: <T = unknown>(p: string, b: unknown) => json<T>(p, 'PUT', b),
  patch: <T = unknown>(p: string, b: unknown) => json<T>(p, 'PATCH', b),
  del: <T = unknown>(p: string) => json<T>(p, 'DELETE'),
  upload: <T = unknown>(p: string, file: File, fields: Record<string, string> = {}) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(fields)) f.append(k, v)
    f.append('file', file)
    return json<T>(p, 'POST', f)
  },
  download: async (p: string, filename: string) => {
    const blob = await (await send(p)).blob()
    if (IS_APP) return (await import('./native')).shareFile(blob, filename)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  },
}
export const saveLogin = async (r: unknown) => { if (IS_APP) await store.save(r as Tokens) }
export const clearLogin = async () => { if (IS_APP) await store.save(null) }
export const fileUrl = (path: string) => `${BASE}${path}`
export const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== '') p.set(k, String(v))
  return p.size ? `?${p}` : ''
}
