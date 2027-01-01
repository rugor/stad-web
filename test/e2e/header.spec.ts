import { expect, test } from './fixtures'

test('menu links go to their pages; the current section is marked', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop menu')
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link')).toHaveText(['Home', 'Posts', 'Support'])
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Support' }).click()
  await expect(page).toHaveURL(/\/support\/$/)
  await expect(nav.getByRole('link', { name: 'Support' })).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current', 'page')
})

test('phone: the menu button slides the page aside to show the menu, which closes after choosing a page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone menu')
  await page.goto('/')
  const menu = page.locator('#mobile-nav')
  await expect(menu).toBeHidden()
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(menu).toBeVisible()
  await expect(page.locator('#header')).toHaveAttribute('style', /translateX\(calc\(-1 \* var\(--menu-width\)\)\)/)
  // The whole menu is on screen, uncovered by the page.
  const box = (await menu.boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
  await menu.getByRole('link', { name: 'Posts' }).click()
  await expect(page).toHaveURL(/\/posts\/$/)
  await expect(menu).toBeHidden()
})

test('phone: Escape and a tap outside close the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone menu')
  await page.goto('/')
  const menu = page.locator('#mobile-nav')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(menu).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(menu).toBeVisible()
  await page.mouse.click(20, 400)
  await expect(menu).toBeHidden()
})

test('logo goes home', async ({ page }) => {
  await page.goto('/support/')
  await page.getByRole('link', { name: 'Stadacona Tenants Collective, home' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('h1')).toHaveText(/Stadacona Tenants Collective/i)
})

test('Instagram in the footer opens in a new tab', async ({ page }) => {
  await page.goto('/')
  const ig = page.locator('footer').getByRole('link', { name: /on Instagram/ })
  await expect(ig).toHaveAttribute('href', /^https:\/\/(www\.)?instagram\.com\//)
  await expect(ig).toHaveAttribute('target', '_blank')
  await expect(ig.locator('svg')).toBeVisible()
})

test('phone: Instagram is in the menu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone menu')
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await expect(page.locator('#mobile-nav').getByRole('link', { name: /on Instagram/ })).toHaveAttribute('target', '_blank')
})

test('the footer lists the menu pages (and Footer links, when there are any)', async ({ page }) => {
  await page.goto('/')
  const header = await page.locator('header nav[aria-label="Main"] a').allTextContents()
  const pages = page.getByRole('navigation', { name: 'Pages' })
  const footer = (await pages.getByRole('link').allTextContents()).map((t) => t.trim())
  if (header.length) expect(footer).toEqual(header.map((t) => t.trim()))
  else expect(footer.length).toBeGreaterThan(0) // phones: the header menu is hidden
  await pages.getByRole('link').last().click()
  await expect(page.locator('h1')).toBeVisible()
})

test('phone menu: the menu pages without a heading, then the Footer links under "More"', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone menu')
  await page.goto('/')
  const more = (await page.getByRole('navigation', { name: 'More' }).getByRole('link').allTextContents()).map((t) => t.trim())
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.locator('#mobile-nav')
  await expect(menu.getByRole('heading')).toHaveCount(more.length ? 1 : 0)
  if (!more.length) return
  await expect(menu.getByRole('heading')).toHaveText('More')
  const list = menu.getByRole('list', { name: 'More' })
  expect((await list.getByRole('link').allTextContents()).map((t) => t.trim())).toEqual(more)
  await list.getByRole('link').first().click()
  await expect(menu).toBeHidden()
  await expect(page.locator('h1')).toBeVisible()
})

test('desktop: the chevron after the menu opens the Footer links ("More"); Escape closes it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop menu (phones have them in the phone menu)')
  await page.goto('/')
  const more = (await page.getByRole('navigation', { name: 'More' }).getByRole('link').allTextContents()).map((t) => t.trim())
  test.skip(!more.length, 'no Footer links in Site settings')
  const chevron = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'More pages' })
  await chevron.click()
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem')).toHaveText(more)
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await expect(chevron).toBeFocused()
  await chevron.click()
  await menu.getByRole('menuitem').first().click()
  await expect(menu).toBeHidden()
  await expect(page.locator('footer').getByRole('link', { name: more[0] })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(new URL(page.url()).pathname).not.toBe('/')
})

test('the first Tab shows "Skip to content", which moves focus past the header to the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard')
  await page.goto('/posts/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => !!document.activeElement?.closest('main, footer, section'))).toBe(true)
})

test('the Accessibility page is under "More" in the footer, the header chevron and the phone menu', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.locator('footer').getByRole('link', { name: 'Accessibility' })).toHaveAttribute('href', '/accessibility/')
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.locator('#mobile-nav').getByRole('link', { name: 'Accessibility' }).click()
  } else {
    await page.getByRole('button', { name: 'More pages' }).click()
    await page.getByRole('menuitem', { name: 'Accessibility' }).click()
  }
  await expect(page).toHaveURL(/\/accessibility\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accessibility')
  await expect(page.getByRole('heading', { name: 'Where we fall short' })).toBeVisible()
  await expect(page).toHaveTitle('Accessibility | Stadacona Tenants Collective')
})
