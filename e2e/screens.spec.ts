import { expect, test } from '@playwright/test'
import { as, noSidewaysScroll, smallTargets, sql, state, type Who } from './helpers'
import { TOURS } from '../components/tour/steps'

test.describe.configure({ mode: 'parallel' })
const SCREENS: Record<Who | 'guest', string[]> = {
  guest: ['/', '/login', '/signup', '/forgot-password', '/help', '/book'],
  customer: ['/my-bookings', '/account', '/book?sector=offices', 'BOOKING'],
  vendor1: ['/vendor', '/vendor/orders', 'VENDOR_ORDER', '/vendor/calendar', '/vendor/team', '/vendor/commission', '/vendor/analytics', '/vendor/profile'],
  vendor2: [],
  admin: ['/admin', '/admin/bookings', 'ADMIN_BOOKING', '/admin/vendor-requests', '/admin/vendors', 'ADMIN_VENDOR', '/admin/services', '/admin/reports', '/admin/finance', '/admin/feedback', '/admin/activity', '/admin/settings'],
}
for (const [who, list] of Object.entries(SCREENS))
  for (const width of [360, 390, 768, 1280])
    if (list.length)
      test(`${who} screens fit at ${width}px`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, storageState: who === 'guest' ? undefined : state(who as Who) })
        const page = await context.newPage()
        const problems: string[] = []
        page.on('pageerror', (e) => problems.push(e.message))
        page.on('console', (m) => { if (m.type() === 'error' && !/401/.test(m.text())) problems.push(m.text()) })
        const n = sql(`select b.number from bookings b join customers c on c.id=b.customer_id join users u on u.id=c.user_id where u.email='customer@test.example' order by b.created_at limit 1`)
        for (const s of list) {
          const url = s === 'BOOKING' ? `/my-bookings/detail?id=${n}` : s === 'VENDOR_ORDER' ? `/vendor/orders/detail?id=${sql(`select b.number from bookings b join vendors v on v.id=b.vendor_id where v.email='vendor1@test.example' order by b.created_at limit 1`) || n}` : s === 'ADMIN_BOOKING' ? `/admin/bookings?id=${n}` : s === 'ADMIN_VENDOR' ? `/admin/vendors?id=${sql('select id from vendors limit 1')}` : s
          await page.goto(url)
          await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
          await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0)
          await page.waitForLoadState('networkidle')
          await noSidewaysScroll(page, `${url} at ${width}px`)
          if (width === 360) expect.soft(await smallTargets(page), `too small to tap on ${url}`).toEqual([])
          if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${who}-${width}-${s.replace(/\W+/g, '_')}.png`, fullPage: true })
        }
        expect(problems).toEqual([])
      })

for (const [id, who] of [['customer', 'customer'], ['vendor', 'vendor1'], ['admin', 'admin']] as const)
  test(`the ${id} guide points at something on every step`, async ({ browser }) => {
    const page = await as(browser, who)
    await page.goto(TOURS[id][0].page)
    await page.getByRole('button', { name: 'Show me how this works' }).click()
    for (const step of TOURS[id]) {
      const card = page.getByRole('dialog')
      await expect(card.getByRole('heading', { name: step.title })).toBeVisible()
      const box = (await card.boundingBox())!, size = page.viewportSize()!
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(size.height)
      await card.getByRole('button', { name: /Next|Finish/ }).click()
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

test('nothing is kept in browser storage', async ({ browser }) => {
  for (const who of ['customer', 'vendor1', 'admin'] as Who[]) {
    const page = await as(browser, who)
    await page.goto('/')
    expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  }
})
