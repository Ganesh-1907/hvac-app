/** Every request to the backend goes through here. */
const BASE = process.env.NEXT_PUBLIC_API_URL ?? ''
export const IS_APP = process.env.NEXT_PUBLIC_APP === '1'

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields: Record<string, string> = {}) { super(message) }
}
type Tokens = { accessToken: string; refreshToken: string; expiresAt: string }
/** The website uses an httpOnly cookie. The mobile app keeps tokens in the phone's secure storage. */
export interface TokenStore { load(): Promise<Tokens | null>; save(t: Tokens | null): Promise<void> }
let memory: Tokens | null = null
let store: TokenStore = { load: async () => memory, save: async (t) => { memory = t } }
/** Call once at app start with a Capacitor secure-storage adapter. Until then, app logins last until it closes. */
export const setTokenStore = (s: TokenStore) => { store = s }

let refreshing: Promise<Tokens | null> | null = null
async function appToken(force = false): Promise<string | null> {
  const t = await store.load()
  if (!t) return null
  if (!force && new Date(t.expiresAt).getTime() - Date.now() > 30_000) return t.accessToken
  // One refresh at a time: a refresh token works only once.
  refreshing ??= (async () => {
    const res = await fetch(`${BASE}/api/auth/token/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Client': 'app' }, body: JSON.stringify({ refreshToken: t.refreshToken }) })
    const next = res.ok ? ((await res.json()) as Tokens) : null
    if (next || res.status === 401) await store.save(next)
    return next
  })().finally(() => { refreshing = null })
  return (await refreshing)?.accessToken ?? null
}

async function send(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers)
  if (IS_APP) {
    headers.set('X-Client', 'app')
    const token = await appToken().catch(() => null)
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  let res: Response
  try { res = await fetch(`${BASE}/api${path}`, { ...init, headers, credentials: IS_APP ? 'omit' : 'same-origin' }) }
  catch { throw new ApiError(0, 'offline', 'Could not connect. Check your internet and try again.') }
  if (IS_APP && retry && res.status === 401 && headers.has('Authorization') && (await appToken(true).catch(() => null))) return send(path, init, false)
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
    const url = URL.createObjectURL(await (await send(p)).blob())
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
