import type { Page, Route } from '@playwright/test'
import { expect, test } from './fixtures'

// The newsletter form (NewsletterForm.vue, on every page above the footer) and /unsubscribe/.
// The CMS is mocked: nothing is saved.
test.use({ allowConsole: /Failed to load resource|status of (400|429|500)/ })

const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*' }
const form = (page: Page) => page.locator('#newsletter-form')
const box = (page: Page) => form(page).getByLabel('Email address')

test('the form is on every page and #newsletter-form links to it', async ({ page }) => {
  // Opening an address with the hash lands on the form, under the header.
  await page.goto('/posts/#newsletter-form')
  await expect(form(page).getByRole('heading', { name: 'Get our newsletter' })).toBeInViewport()
  // A link to it from another page, followed inside the site: "Sign up again" after unsubscribing.
  await page.route(/\/stad\/v1\/unsubscribe/, (r) => r.fulfill({ status: 200, headers: json, body: '{"ok":true}' }))
  await page.goto(`/unsubscribe/?t=${'b'.repeat(48)}`)
  await page.getByRole('button', { name: 'Unsubscribe' }).click()
  await page.getByRole('link', { name: 'Sign up again' }).click()
  await expect(page).toHaveURL(/\/#newsletter-form$/)
  await expect(form(page).getByRole('heading', { name: 'Get our newsletter' })).toBeInViewport()
  // …scrolled down to it (Home is longer than the screen), not left at the top.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
})

test('checks the address before sending and explains what is wrong', async ({ page }) => {
  let calls = 0
  await page.route(/\/stad\/v1\/subscribe/, (r) => { calls++; return r.fulfill({ status: 200, headers: json, body: '{"ok":true}' }) })
  await page.goto('/')
  await form(page).getByRole('button', { name: 'Sign up' }).click()
  await expect(form(page).getByRole('alert')).toHaveText('Please enter your email address.')
  await expect(box(page)).toHaveAttribute('aria-invalid', 'true')
  await expect(box(page)).toBeFocused()
  await box(page).fill('name@')
  await expect(form(page).getByRole('alert')).toHaveText(/valid email address/) // re-checked while typing
  await box(page).fill('name@example.com')
  await expect(form(page).getByRole('alert')).toHaveCount(0)
  expect(calls).toBe(0)
})

test('sends, shows it is sending, thanks, and resets for another address', async ({ page }) => {
  let release!: () => void
  const sent: string[] = []
  await page.route(/\/stad\/v1\/subscribe/, async (r: Route) => {
    sent.push(r.request().postData() ?? '')
    await new Promise<void>((res) => (release = res))
    await r.fulfill({ status: 200, headers: json, body: '{"ok":true}' })
  })
  await page.goto('/posts/')
  await box(page).fill(' friend@example.com ')
  await box(page).press('Enter')
  const button = form(page).getByRole('button', { name: 'Sending' })
  await expect(button).toBeDisabled()
  await expect(box(page)).toBeDisabled()
  await expect(form(page).locator('.nl-progress')).toBeVisible()
  release()
  await expect(form(page).getByRole('status')).toContainText('You’re on the list')
  const body = new URLSearchParams(sent[0])
  expect(body.get('emailAddress')).toBe('friend@example.com')
  expect(body.get('source_path')).toBe('/posts/')
  expect(body.get('website')).toBe('')
  const again = form(page).getByRole('button', { name: 'Sign up another address' })
  await expect(again).toBeFocused()
  await again.click()
  await expect(box(page)).toHaveValue('')
  await expect(box(page)).toBeFocused()
})

test('a refusal or a network failure is shown, and the address is kept to try again', async ({ page }) => {
  let status = 429
  await page.route(/\/stad\/v1\/subscribe/, (r) => (status ? r.fulfill({ status, headers: json, body: '{}' }) : r.abort()))
  await page.goto('/')
  await box(page).fill('friend@example.com')
  await form(page).getByRole('button', { name: 'Sign up' }).click()
  await expect(form(page).getByRole('alert')).toHaveText(/Too many tries/)
  await expect(box(page)).toHaveValue('friend@example.com')
  status = 0
  await form(page).getByRole('button', { name: 'Sign up' }).click()
  await expect(form(page).getByRole('alert')).toHaveText(/weren’t signed up/)
})

test.describe('unsubscribe', () => {
  const TOKEN = 'a'.repeat(48)
  test('the email link asks first, then unsubscribes', async ({ page }) => {
    let token = ''
    await page.route(/\/stad\/v1\/unsubscribe/, (r) => { token = new URLSearchParams(r.request().postData() ?? '').get('token') ?? ''; return r.fulfill({ status: 200, headers: json, body: '{"ok":true}' }) })
    await page.goto(`/unsubscribe/?t=${TOKEN}`)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    await page.getByRole('button', { name: 'Unsubscribe' }).click()
    await expect(page.getByText('You’re unsubscribed')).toBeVisible()
    expect(token).toBe(TOKEN)
  })
  test('without a link: a form takes the address, checks it, and unsubscribes it', async ({ page }) => {
    const sent: string[] = []
    await page.route(/\/stad\/v1\/unsubscribe/, (r) => { sent.push(r.request().postData() ?? ''); return r.fulfill({ status: 200, headers: json, body: '{"ok":true}' }) })
    await page.goto('/unsubscribe/')
    const main = page.locator('main')
    await expect(main.getByRole('heading', { name: 'Stop getting our newsletter' })).toBeVisible()
    await expect(page.locator('#newsletter-form')).toHaveCount(0) // no sign-up form on this page
    await expect(main.getByRole('button', { name: 'Unsubscribe' })).toBeVisible()
    await main.getByRole('button', { name: 'Unsubscribe' }).click()
    await expect(main.getByRole('alert')).toHaveText('Please enter your email address.')
    expect(sent).toHaveLength(0)
    await main.getByLabel('Email address').fill('friend@example.com')
    await main.getByRole('button', { name: 'Unsubscribe' }).click()
    await expect(main.getByRole('status')).toContainText('You’re unsubscribed.')
    const body = new URLSearchParams(sent[0])
    expect(body.get('emailAddress')).toBe('friend@example.com')
    expect(body.get('token')).toBeNull()
    await expect(main.getByRole('button', { name: 'Unsubscribe another address' })).toBeFocused()
  })

  test('the title and the form line up with the header (logo)', async ({ page }) => {
    await page.goto('/unsubscribe/')
    const logo = (await page.getByRole('link', { name: /home$/ }).first().boundingBox())!
    expect(Math.abs((await page.locator('h1').boundingBox())!.x - logo.x)).toBeLessThan(2)
    expect(Math.abs((await page.locator('main h2').boundingBox())!.x - logo.x)).toBeLessThan(2)
  })
})
