import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The image grid (ImageGrid.vue: Isotope masonry + the post viewer) on a page with "Image rows",
// shown through /preview/ with a made-up CMS response, so it doesn't depend on WordPress.
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const svg = (fill: string, w: number, h: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${fill}"/></svg>`)}`
const media = (id: number, w: number, h: number, caption = '') => ({
  id, alt_text: `Photo ${id}`, mime_type: 'image/jpeg', source_url: svg(['#5c544d', '#e6f1f6', '#111', '#bd3710', '#999'][id % 5]!, w, h),
  caption: { rendered: caption ? `<p>${caption}</p>` : '' }, media_details: { width: w, height: h, sizes: {} },
})
const MEDIA = [media(21, 1600, 1000, 'The front. (Photo: STC)'), media(22, 800, 1200), media(23, 1200, 1200), media(24, 1600, 900), media(25, 900, 1400)]
const PAGE = {
  id: 50, slug: 'images', date: '2026-12-30T10:00:00', modified: '2026-12-30T10:00:00',
  title: { rendered: 'Images' }, content: { rendered: '<p>Photos of the Stadacona.</p>' }, excerpt: { rendered: '' },
  // Two rows: the grid shows row 1's photos first; 21 is in both rows and shows once.
  fields: { image_rows: [{ label: 'The building', images: [21, 22] }, { label: 'Rally', images: [23, 24, 21, 25] }] },
}

async function openGrid(page: Page) {
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(PAGE) }))
  await page.route(/\/wp-json\/wp\/v2\/media/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(MEDIA) }))
  await page.goto(`/preview/?type=page&id=50&exp=9999999999&sig=${'a'.repeat(64)}`)
  await expect(page.locator('h1')).toHaveText('Images')
  await expect(page.locator('.isotope-grid.isotope-ready')).toBeVisible()
}
const tiles = (page: Page) => page.locator('.image-grid .grid-item img')

test('all rows in one masonry grid, in order, every photo loaded lazily at its own proportions', async ({ page }) => {
  await openGrid(page)
  await expect(tiles(page)).toHaveCount(5)
  expect(await tiles(page).evaluateAll((els) => els.map((e) => e.getAttribute('alt')))).toEqual(['Photo 21', 'Photo 22', 'Photo 23', 'Photo 24', 'Photo 25'])
  expect(await tiles(page).evaluateAll((els) => els.every((e) => e.getAttribute('loading') === 'lazy'))).toBe(true)
  // Isotope placed them in columns (3 from tablets up, 2 on phones), on the header's grid: the
  // grid's edges line up with the logo and the header's last button.
  const lefts = await page.locator('.image-grid .grid-item').evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().left)))])
  expect(lefts.length).toBe(page.viewportSize()!.width >= 768 ? 3 : 2)
  const grid = (await page.locator('.image-grid').boundingBox())!
  const logo = (await page.getByRole('link', { name: /home$/ }).first().boundingBox())!
  // The header's last button: Search on wide screens, the menu button on phones.
  const right = Math.max(...await page.locator('header button:visible').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().right)))
  expect(Math.abs(grid.x - logo.x)).toBeLessThan(2)
  expect(Math.abs(grid.x + grid.width - right)).toBeLessThan(2)
  expect(Math.abs((await page.locator('h1').boundingBox())!.x - logo.x)).toBeLessThan(2)
  await expect(page.locator('.image-grid .grid-item').first()).toHaveCSS('position', 'absolute')
  // Tall photo stays tall: proportions kept (800 × 1200).
  const b = (await tiles(page).nth(1).boundingBox())!
  expect(Math.abs(b.height / b.width - 1.5)).toBeLessThan(0.03)
})

test('every photo opens the viewer, which cycles through all of them', async ({ page }) => {
  await openGrid(page)
  await page.getByRole('button', { name: /^View image 3 of 5 full screen: Photo 23/ }).click()
  const v = page.getByRole('dialog', { name: 'Image viewer' })
  await expect(v).toContainText('3 of 5')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(v).toContainText('1 of 5')
  await expect(v.locator('.caption.current')).toHaveText('The front. (Photo: STC)')
  await page.keyboard.press('Escape')
  await expect(v).toBeHidden()
})

test('a page without Image rows has no grid', async ({ page }) => {
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify({ ...PAGE, fields: {} }) }))
  await page.goto(`/preview/?type=page&id=50&exp=9999999999&sig=${'a'.repeat(64)}`)
  await expect(page.locator('h1')).toHaveText('Images')
  await expect(page.locator('.image-grid')).toHaveCount(0)
})
