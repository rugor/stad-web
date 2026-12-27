import { expect, test } from '@playwright/test'

test('search finds posts and pages, opens a result, and closes', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Search' }).click()
  const dialog = page.getByRole('dialog', { name: 'Search' })
  await expect(dialog).toBeVisible()
  const box = dialog.getByRole('searchbox')
  await expect(box).toBeFocused()
  await expect(box).toHaveCSS('font-family', /GT Maru/)

  await box.fill('support')
  await expect(dialog.getByRole('status')).toHaveText(/\d+ results?/)
  await expect(dialog.getByRole('link', { name: 'Support' })).toBeVisible()

  await box.fill('zzqxnothing')
  await expect(dialog.getByRole('status')).toHaveText('No results')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Search' })).toBeFocused()

  // Reopens empty; following a result navigates and closes the panel.
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(box).toHaveValue('')
  await box.fill('support')
  await dialog.getByRole('link', { name: 'Support' }).first().click()
  await expect(page).toHaveURL(/\/support\/$/)
  await expect(dialog).toBeHidden()
})
