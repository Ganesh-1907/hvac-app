import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, type Browser, type Page } from '@playwright/test'

export const PASSWORD = 'test-pass-12345'
export type Who = 'customer' | 'vendor1' | 'vendor2' | 'admin'
export const state = (who: Who) => `test-results/state-${who}.json`
export const as = async (browser: Browser, who: Who) => (await browser.newContext({ storageState: state(who) })).newPage()

export const sql = (q: string) => execFileSync('psql', [`${process.env.E2E_PG ?? 'postgres://hvac:hvac@localhost:5432'}/hvac_e2e`, '-Atqc', q], { encoding: 'utf8' }).trim()
/** The newest 6-digit code emailed to an address. */
export async function emailedCode(email: string) {
  let code = ''
  await expect.poll(() => (code = readFileSync('e2e/.backend.log', 'utf8').split(`To ${email}`).slice(1).at(-1)?.match(/\b\d{6}\b/)?.[0] ?? ''), { timeout: 15_000 }).not.toBe('')
  return code
}
export async function noSidewaysScroll(page: Page, where: string) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(wide, `${where} scrolls sideways by ${wide}px`).toBeLessThanOrEqual(0)
}
/** Buttons and fields under 44 px on a phone. Links inside a sentence are left out, as in the WCAG rule. */
export const smallTargets = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea')].flatMap((e) => {
  // A label around a tick box or a file field is what people tap.
  const input = e as HTMLInputElement
  const tap = ['checkbox', 'file'].includes(input.type) ? (e.closest('label') ?? e) : e
  const box = tap.getBoundingClientRect(), style = getComputedStyle(e)
  if (!box.width || style.visibility === 'hidden' || (e.tagName === 'A' && style.display === 'inline')) return []
  return box.height < 43.5 || box.width < 43.5 ? [`${e.tagName} "${(e.getAttribute('aria-label') ?? e.textContent ?? input.type).trim().slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`] : []
}))
/** Chooses from one of our dropdowns by its text, or by position. */
export async function pick(page: Page, label: string, option: string | number) {
  await page.getByLabel(label, { exact: true }).click()
  const list = page.getByRole('listbox')
  await (typeof option === 'number' ? list.getByRole('option').nth(option) : list.getByRole('option', { name: option, exact: true })).click()
  await expect(list).toHaveCount(0)
}
export const numberOf = (page: Page) => new URL(page.url()).searchParams.get('id')!

/** Fills the booking form and pays. Leaves the page on the booking. */
export async function book(page: Page, day: number, qty = 2, payNow = true) {
  await page.request.delete("/api/booking-drafts/current", { headers: { origin: "http://localhost:3100" } })
  await page.goto("/book?sector=offices")
  await page.getByRole('button', { name: /AHU/ }).first().click()
  await page.getByLabel(/Number of/).first().fill(String(qty))
  await page.getByRole('button', { name: 'Continue' }).click()
  await pick(page, 'City', 'Hyderabad')
  await pick(page, 'Locality', 'Madhapur')
  await page.getByLabel('Site address').fill('Tower 1, Cyber Park')
  await page.getByRole('radiogroup', { name: 'Date' }).getByRole('radio').nth(day).click()
  await page.getByRole('radio', { name: /11 AM – 2 PM/ }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel('Company name').fill('Acme Offices')
  await page.getByLabel('Contact name').fill('Asha')
  await page.getByLabel('Mobile number').fill('9876543210')
  await page.getByRole('button', { name: 'Continue' }).click()
  if (!payNow) await page.getByRole('button', { name: 'Confirm booking' }).click()
  else {
    await page.getByRole('button', { name: /^Pay ₹/ }).click()
    await page.getByRole('dialog', { name: 'Test payment' }).getByRole('button', { name: /^Pay/ }).click()
  }
  await page.waitForURL(/my-bookings\/detail/)
  return numberOf(page)
}
/** Which vendor has the order now. */
export async function offeredTo(number: string): Promise<'vendor1' | 'vendor2'> {
  let email = ''
  await expect.poll(() => (email = sql(`select v.email from booking_offers o join bookings b on b.id=o.booking_id join vendors v on v.id=o.vendor_id where b.number='${number}' and o.status='offered'`)), { timeout: 15_000 }).not.toBe('')
  return email.split('@')[0] as 'vendor1'
}
export async function acceptAndAssign(page: Page, number: string) {
  await page.goto(`/vendor/orders/detail?id=${number}`)
  await page.getByRole('button', { name: 'Accept' }).click()
  const d = page.getByRole('dialog', { name: 'Choose a technician' })
  await d.getByRole('radio').first().click()
  await d.getByRole('button', { name: 'Assign' }).click()
  // Days ahead of the visit, work cannot start. Then bring the visit close.
  await expect(page.getByText(/You can start from 24 hours before/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start work' })).toBeDisabled()
  sql(`update bookings set date = date - 30 where number='${number}'`)
  await expect(page.getByRole('button', { name: 'Start work' })).toBeEnabled()
}
export async function finish(page: Page) {
  await page.getByRole('button', { name: 'Complete job' }).click()
  const d = page.getByRole('dialog', { name: 'Complete the job' })
  for (const box of await d.getByRole('checkbox').all()) await box.check()
  await d.getByRole('button', { name: 'Complete job' }).click()
  await expect(page.getByText('Job complete', { exact: true })).toBeVisible()
}
