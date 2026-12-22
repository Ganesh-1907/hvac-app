import { expect, test } from '@playwright/test'
import { as, book, PASSWORD, state, type Who } from './helpers'

const HOME = { customer: '/my-bookings', vendor1: '/vendor', vendor2: '/vendor', admin: '/admin' }
for (const who of Object.keys(HOME) as Who[])
  test(`sign in as ${who}, and skip the guide`, async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill(`${who}@test.example`)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL(`**${HOME[who]}`)
    await page.getByRole('dialog').getByRole('button', { name: 'Skip' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.context().storageState({ path: state(who) })
  })

test('one booking exists for the screen checks', async ({ browser }) => { await book(await as(browser, 'customer'), 1) })
