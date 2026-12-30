import { expect, test } from './fixtures'

// The contact email on Support (ContactEmail.vue): not in the page as text; shown after a click.
// Uses the real build: skipped while Site settings → Contact email is empty.
test('Support: the email appears only after "Show email address", as a mailto link', async ({ page }) => {
  await page.goto('/support/')
  const show = page.getByRole('button', { name: 'Show email address' })
  test.skip(await show.count() === 0, 'no contact email set in WordPress')
  expect(await page.content()).not.toMatch(/mailto:/)
  await show.click()
  const link = page.locator('.contact-email a[href^="mailto:"]')
  await expect(link).toBeVisible()
  await expect(link).toBeFocused()
  expect(await link.textContent()).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
  await expect(page.getByRole('button', { name: 'Copy email address' })).toBeVisible()
})
