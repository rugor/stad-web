import { expect, test } from './fixtures'

// The contact email on Support (ContactEmail.vue): not in the page as text; shown after a click.
// Uses the real build: skipped while Site settings → Contact email is empty.
test('Support: the email appears only after "Show email address", as a mailto link', async ({ page }) => {
  await page.goto('/support/')
  const show = page.locator('main').getByRole('button', { name: 'Show email address' })
  test.skip(await show.count() === 0, 'no contact email set in WordPress')
  const before = await page.content() // (the page text may have other email links, e.g. the City's)
  await show.click()
  const link = page.locator('main .contact-email a[href^="mailto:"]')
  await expect(link).toBeVisible()
  await expect(link).toBeFocused()
  const address = (await link.textContent())!.trim()
  expect(address).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  expect(before).not.toContain(address) // not in the page until the click
  await expect(page.locator('main').getByRole('button', { name: 'Copy email address' })).toBeVisible()
})

test('Footer: the same "Show email address" on every page, below the social links', async ({ page }) => {
  await page.goto('/')
  const footer = page.locator('footer')
  const show = footer.getByRole('button', { name: 'Show email address' })
  test.skip(await show.count() === 0, 'no contact email set in WordPress')
  expect(await page.content()).not.toMatch(/mailto:/)
  await show.click()
  const link = footer.locator('.contact-email a[href^="mailto:"]')
  await expect(link).toBeFocused()
  expect((await link.textContent())!.trim()).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  await expect(footer.getByRole('button', { name: 'Copy email address' })).toBeVisible()
})
