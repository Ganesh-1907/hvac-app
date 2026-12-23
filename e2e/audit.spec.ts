import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { acceptAndAssign, as, book, finish, offeredTo, PASSWORD, sql } from './helpers'

/** Gaps found when every screen was checked against the plan. */
const visible = 'visible=true'
/** A customer of its own, so signing out or saving a draft never disturbs the other tests. */
const newCustomer = (name: string) => {
  const email = `${name}-${Date.now()}@test.example`
  sql(`with u as (insert into users (email, password_hash, role, email_verified_at, tours, created_at) select '${email}', password_hash, 'customer', now(), '{"customer":"skipped"}', now() from users where email='customer@test.example' returning id)
    insert into customers (user_id, company_name, contact_name, phone, created_at) select id, '${name}', 'Asha', '9876543210', now() from u`)
  return email
}
const signIn = async (page: Page, email: string) => {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('an expired login asks to sign in, then returns to the same page', async ({ page }) => {
  const email = newCustomer('expired')
  await page.goto('/login')
  await signIn(page, email)
  await page.waitForURL('**/my-bookings')
  await page.goto('/account')
  await expect(page.getByLabel('Company name')).toHaveValue('expired')
  sql(`delete from sessions where user_id = (select id from users where email='${email}')`)
  // Nobody touches the page: the next check for news finds out.
  await page.waitForURL(/\/login\?next=%2Faccount/, { timeout: 25_000 })
  await signIn(page, email)
  await page.waitForURL('**/account')
})

test('a booking begun on one device continues on another', async ({ browser }) => {
  const email = newCustomer('twodevices')
  const phone = await (await browser.newContext()).newPage()
  await phone.goto('/login?next=/book')
  await signIn(phone, email)
  await phone.waitForURL('**/book')
  await phone.getByRole('radio', { name: /Offices|office/ }).first().click()
  await phone.getByRole('button', { name: 'Continue' }).click()
  await phone.getByRole('button', { name: /AHU/ }).first().click()
  const saved = phone.waitForResponse((r) => r.url().endsWith('/booking-drafts/current') && r.request().method() === 'PUT' && (r.request().postData() ?? '').includes('"qty":7'))
  await phone.getByLabel(/Number of/).first().fill('7')
  await saved
  const laptop = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await laptop.goto('/login?next=/book')
  await signIn(laptop, email)
  await laptop.waitForURL('**/book')
  await expect(laptop.getByLabel(/Number of/).first()).toHaveValue('7')
})

for (const how of ['signs in after looking at an empty form', 'is signed out in the middle'])
  test(`a saved booking form is not lost when someone ${how}`, async ({ page }) => {
    const email = newCustomer('draft'), user = `(select id from users where email='${email}')`
    const data = { step: 1, draft: { sectorId: 'offices', items: [{ serviceId: 'ahu', qty: 7, equipment: 'Single-skin AHU', size: 'Small' }], cityId: '', localityId: '', address: '', date: '2099-01-01', slot: 1, companyName: '', contactName: '', contactPhone: '', gstin: '', notes: '' } }
    sql(`insert into booking_drafts (user_id, data, updated_at) values (${user}, '${JSON.stringify(data)}', now())`)
    const middle = how.includes('middle')
    if (middle) {
      await page.goto('/login?next=/book')
      await signIn(page, email)
      await expect(page.getByLabel(/Number of/).first()).toHaveValue('7')
      sql(`delete from sessions where user_id = ${user}`)
    } else await page.goto('/book')
    // Links only from here: a reload would hide the problem.
    await page.getByRole('link', { name: 'Sign in' }).first().click({ timeout: 25_000 })
    await page.waitForURL(/\/login/)
    await signIn(page, email)
    await page.waitForURL('**/my-bookings')
    await page.getByRole('link', { name: /New booking|Book a service|Book/ }).locator(visible).first().click()
    await expect(page.getByLabel(/Number of/).first()).toHaveValue('7')
    await page.waitForTimeout(1500)
    expect(sql(`select data->'draft'->'items'->0->>'qty' from booking_drafts where user_id = ${user}`)).toBe('7')
  })

test('a sector link shows its limits, and a closed sector cannot be booked', async ({ page }) => {
  sql(`update sectors set enabled = true where id = 'pharma'`)
  await page.goto('/book?sector=pharma')
  await expect(page.getByText(/Cleanrooms, HEPA systems/)).toBeVisible()
  await page.goto('/book?sector=hospitals')
  await expect(page.getByText(/not open for bookings yet/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
  await page.getByRole('button', { name: 'Choose another sector' }).click()
  await expect(page.getByText('Which kind of facility?')).toBeVisible()
  await page.getByRole('radio', { name: /Offices|office/ }).first().click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText(/^Services for/)).toBeVisible()
})

test('prices say "from" until they are final, and a contract lists each equipment type once', async ({ page }) => {
  await page.goto('/book?sector=offices')
  await expect(page.getByRole('button', { name: /AHU.*from ₹/ }).first()).toBeVisible()
  await page.getByRole('button', { name: /AMC|contract/i }).first().click()
  const kinds = page.getByLabel('Equipment category')
  const add = page.getByRole('button', { name: 'Add category' })
  while (await add.isVisible()) await add.click()
  const picked = await kinds.evaluateAll((all) => all.map((x) => (x as HTMLSelectElement).value))
  expect(picked.length).toBeGreaterThan(3)
  expect(new Set(picked).size).toBe(picked.length)
  await expect(page.getByText(/only once/)).toHaveCount(0)
})

test('one vendor’s performance is shown to that vendor and to an admin', async ({ browser }) => {
  const vendor = await as(browser, 'vendor1')
  await vendor.goto('/vendor/analytics')
  await vendor.getByLabel('Group by').selectOption('month')
  await expect(vendor.getByText('Before GST').locator(visible).first()).toBeVisible()
  const admin = await as(browser, 'admin')
  await admin.goto(`/admin/vendors?id=${sql(`select id from vendors where email='vendor1@test.example'`)}`)
  await expect(admin.getByRole('heading', { name: 'Performance' })).toBeVisible()
  await expect(admin.getByText('Orders offered')).toBeVisible()
  await admin.getByLabel('Group by').selectOption('week')
  await expect(admin.getByText('Before GST').locator(visible).first()).toBeVisible()
})

test('a photo, a hidden rating and a payout are all kept', async ({ browser }) => {
  const customer = await (await browser.newContext()).newPage(), admin = await as(browser, 'admin')
  await customer.goto('/login')
  await signIn(customer, newCustomer('photos'))
  await customer.waitForURL('**/my-bookings')
  const n = await book(customer, 9)
  const vendor = await as(browser, await offeredTo(n))
  await acceptAndAssign(vendor, n)
  await vendor.getByRole('button', { name: 'Start work' }).click()
  await vendor.getByLabel('Add job photo').setInputFiles({ name: 'site.png', mimeType: 'image/png', buffer: readFileSync('public/icon-light-32x32.png') })
  await expect(vendor.getByAltText('Job photo 1')).toBeVisible()
  await finish(vendor)
  await customer.reload()
  const photo = customer.getByAltText('Job photo 1')
  await expect(photo).toBeVisible()
  expect(await photo.evaluate((x: HTMLImageElement) => x.decode().then(() => x.naturalWidth))).toBe(32)
  await customer.getByRole('radio', { name: '2 stars' }).click()
  await customer.getByRole('button', { name: /submit|send/i }).click()
  await expect(customer.getByText('Thank you for your rating.')).toBeVisible()
  const rating = () => sql(`select coalesce(max(f.hidden::int), 0) from feedback f join bookings b on b.id=f.booking_id where b.number='${n}'`)
  await admin.goto('/admin/feedback')
  await admin.locator('div.flex-col', { has: admin.getByRole('link', { name: new RegExp(n) }) }).last().getByRole('button', { name: 'Hide' }).click()
  await expect.poll(rating).toBe('1')

  await admin.goto('/admin/finance')
  await admin.getByRole('button', { name: 'Record payout' }).first().click()
  await admin.getByLabel('Bank reference (UTR)').fill(`UTR-${n}`)
  await admin.getByRole('button', { name: 'Record', exact: true }).click()
  await expect(admin.getByRole('heading', { name: 'Payment history' })).toBeVisible()
  await expect(admin.getByText(`UTR-${n}`).locator(visible).first()).toBeVisible()
})

test('a new price reaches the customer site, and every report downloads', async ({ browser, page }) => {
  const admin = await as(browser, 'admin')
  await admin.goto('/admin/services')
  await admin.getByLabel('Search table').fill('filter')
  await admin.getByText(/filter/i).locator(visible).first().click()
  await admin.getByLabel('Base price (₹, before GST)').fill('4321')
  await admin.getByRole('button', { name: 'Save' }).click()
  await expect(admin.getByText('Service saved')).toBeVisible()
  await page.goto('/book?sector=offices')
  await expect(page.getByText(/4,321/).first()).toBeVisible()

  await admin.goto('/admin/reports')
  for (const tab of ['Turnover', 'Vendors by city', 'Vendor ranking', 'Customers']) {
    await admin.getByRole('tab', { name: tab }).click()
    const file = admin.waitForEvent('download')
    await admin.getByRole('button', { name: 'Download for Excel' }).click()
    expect(readFileSync((await (await file).path())!, 'utf8').split('\r\n').length, tab).toBeGreaterThan(1)
    await expect(admin.getByRole('button', { name: 'Download for Excel' })).toBeEnabled()
  }
  await expect(admin.getByText(/\d+ (company|companies) ordered/)).toBeVisible()
})

test('a vendor can be suspended and brought back', async ({ browser }) => {
  const id = sql(`with u as (insert into users (email, password_hash, role, email_verified_at, created_at) values ('away-${Date.now()}@test.example', 'x', 'vendor', now(), now()) returning id)
    insert into vendors (user_id, name, contact_name, city_id, status, active, created_at) select id, 'Away Cooling', 'Ravi', 'mumbai', 'approved', false, now() from u returning id`)
  const admin = await as(browser, 'admin')
  await admin.goto(`/admin/vendors?id=${id}`)
  await admin.getByRole('button', { name: 'Suspend' }).click()
  await admin.getByRole('button', { name: 'Suspend vendor' }).click()
  await admin.getByRole('button', { name: 'Reactivate' }).click()
  await expect(admin.getByRole('button', { name: 'Suspend' })).toBeVisible()
  expect(sql(`select status from vendors where id='${id}'`)).toBe('approved')
})

test('when the server is down, people can try again', async ({ browser }) => {
  const page = await as(browser, 'customer')
  await page.route('**/api/bookings', (r) => r.abort())
  await page.goto('/my-bookings')
  const again = page.getByRole('button', { name: 'Try again' })
  await expect(again).toBeVisible({ timeout: 20_000 })
  await page.unroute('**/api/bookings')
  await again.click()
  await expect(page.getByText(/HV-\d+/).first()).toBeVisible()
})

test('the browser tab has an icon, and data left by the old prototype is removed', async ({ page }) => {
  await page.goto('/')
  const icon = await page.locator('link[rel="icon"]').first().getAttribute('href')
  expect((await page.request.get(icon!)).status()).toBe(200)
  await page.evaluate(() => { localStorage.setItem('hvac_platform_state', 'old'); localStorage.setItem('other', 'keep') })
  await page.reload()
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage))).toEqual(['other'])
})

test('an admin adds a sector and customers see it', async ({ browser, page }, info) => {
  const name = `Schools ${info.project.name} ${Date.now()}`
  const admin = await as(browser, 'admin')
  await admin.goto('/admin/services')
  await admin.getByRole('tab', { name: 'Sectors' }).or(admin.getByRole('button', { name: 'Sectors', exact: true })).first().click()
  await admin.getByRole('button', { name: 'Add sector' }).click()
  const form = admin.getByRole('dialog')
  await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled()
  await form.getByLabel('Name', { exact: true }).fill(name)
  await form.getByLabel('Description').fill('Classrooms and labs.')
  await form.getByRole('radio', { name: 'Lab' }).click()
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(admin.getByText('Sector added')).toBeVisible()
  await expect(admin.getByRole('switch', { name: `${name} open for booking` })).toBeVisible()
  await page.goto('/book')
  await expect(page.getByRole('radio', { name: new RegExp(name) })).toBeEnabled()
  sql(`delete from sectors where name = '${name}'`)
})
