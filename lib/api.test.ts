import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules() })
const tick = (ms: number) => new Promise((r) => setTimeout(r, ms))
type T = { accessToken: string; refreshToken: string; expiresAt: string }
const token = (n: number, life = 900_000): T => ({ accessToken: `a${n}`, refreshToken: `r${n}`, expiresAt: new Date(Date.now() + life).toISOString() })

/** A phone store that answers slowly, and a server that treats a reused refresh token as theft. */
async function phone(first: T, loads: number[]) {
  vi.stubEnv('NEXT_PUBLIC_APP', '1')
  let saved: T | null = first, n = 1, valid = 'a1', theft = false, refreshes = 0
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    await tick(5)
    if (url.endsWith('/token/refresh')) {
      refreshes++
      if (JSON.parse(init.body as string).refreshToken !== `r${n}`) { theft = true; return new Response('{}', { status: 401 }) }
      valid = `a${++n}`
      return Response.json(token(n))
    }
    return new Headers(init.headers).get('Authorization') === `Bearer ${valid}` ? Response.json({ ok: true }) : new Response('{}', { status: 401 })
  })
  const { api, setTokenStore } = await import('./api')
  setTokenStore({ load: async () => { const t = saved; await tick(loads.shift() ?? 1); return t }, save: async (t) => { await tick(1); saved = t } })
  return { api, state: () => ({ theft, refreshes, saved }), revoke: () => { valid = 'none' } }
}
test('a slow phone store never sends the same refresh token twice', async () => {
  // The second request reads the old token, then waits until the first has finished refreshing.
  const p = await phone(token(1, 0), [1, 40])
  await expect(Promise.all([p.api.get('/x'), p.api.get('/y')])).resolves.toEqual([{ ok: true }, { ok: true }])
  expect(p.state()).toMatchObject({ theft: false, refreshes: 1, saved: { refreshToken: 'r2' } })
})
test('two requests refused together refresh once', async () => {
  const p = await phone(token(1), [])
  p.revoke()
  await expect(Promise.all([p.api.get('/x'), p.api.get('/y')])).resolves.toHaveLength(2)
  expect(p.state()).toMatchObject({ theft: false, refreshes: 1 })
})
