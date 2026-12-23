import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The post image viewer (PostLightbox.vue, ported from reissue.pub), on a post shown through
// /preview/ with a made-up CMS response, so the test doesn't depend on what's in WordPress.
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const svg = (fill: string, w = 800, h = 500) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${fill}"/></svg>`)}`
const figure = (id: number, fill: string, caption: string) =>
  `<figure class="wp-block-image size-full"><img width="800" height="500" src="${svg(fill)}" alt="Photo ${id}" class="wp-image-${id}" sizes="auto, (max-width: 800px) 100vw, 800px"><figcaption class="wp-element-caption">${caption}</figcaption></figure>`
const POST = {
  id: 41,
  slug: 'photos',
  date: '2026-12-20T10:00:00',
  modified: '2026-12-20T10:00:00',
  title: { rendered: 'Photos from the meeting' },
  content: { rendered: `<p>Intro.</p>${figure(1, '#bd3710', 'First. (Photo: A/CBC)')}<p>Middle.</p>${figure(2, '#111111', 'Second.')}${figure(3, '#e6f1f6', 'Third.')}<p><a href="/x/"><img src="${svg('#999')}" alt="linked" class="wp-image-4"></a></p>` },
  excerpt: { rendered: '' },
  featured_image: { id: 9, url: svg('#5c544d', 1200, 800), width: 1200, height: 800, alt: 'The building' },
  fields: {},
}

async function openPost(page: Page) {
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(POST) }))
  await page.route(/\/wp-json\/wp\/v2\/(media|categories)/, (r) => r.fulfill({ status: 200, headers: json, body: '[]' }))
  await page.goto(`/preview/?type=post&id=41&exp=9999999999&sig=${'a'.repeat(64)}`)
  await expect(page.locator('h1')).toHaveText('Photos from the meeting')
}
const zooms = (page: Page) => page.locator('.post-content button.zoom')
const viewer = (page: Page) => page.getByRole('dialog', { name: 'Image viewer' })

test.describe('post image viewer', () => {
  test('the featured image and the body images each get one button (not linked ones); body images fill the column', async ({ page }) => {
    await openPost(page)
    await expect(zooms(page)).toHaveCount(4)
    await expect(zooms(page).first()).toHaveAccessibleName('View image 1 of 4 full screen: The building')
    await expect(zooms(page).nth(2)).toHaveAccessibleName('View image 3 of 4 full screen: Photo 2')
    const img = page.locator('.post-content figure.wp-block-image img').first()
    const col = (await page.locator('.post-content').boundingBox())!
    expect(Math.abs((await img.boundingBox())!.width - col.width)).toBeLessThan(2)
    await expect(img).toHaveAttribute('sizes', '(min-width: 768px) 768px, 100vw')
  })

  test('opens at the clicked image, arrows wrap, Escape closes and returns focus', async ({ page }) => {
    await openPost(page)
    await zooms(page).nth(2).click()
    const v = viewer(page)
    await expect(v).toBeVisible()
    await expect(v).toContainText('3 of 4')
    await expect(v.locator('.caption.current')).toHaveText('Second.')
    await page.keyboard.press('ArrowRight')
    await expect(v).toContainText('4 of 4')
    await page.keyboard.press('ArrowRight')
    await expect(v).toContainText('1 of 4')
    await page.keyboard.press('ArrowRight')
    await expect(v.locator('.caption.current')).toHaveText('First. (Photo: A/CBC)')
    await v.getByRole('button', { name: 'Previous image' }).click()
    await expect(v).toContainText('1 of 4')
    // The site's cream, not black.
    await expect(v).toHaveCSS('background-color', 'rgb(251, 248, 244)')
    await expect(page.locator('html')).toHaveCSS('overflow', 'hidden')
    await page.keyboard.press('Escape')
    await expect(v).toBeHidden()
    await expect(zooms(page).first()).toBeFocused()
  })

  test('close button and swipe', async ({ page }) => {
    await openPost(page)
    await zooms(page).first().click()
    const box = (await viewer(page).locator('.frame').boundingBox())!
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + box.width * 0.7, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.3, y, { steps: 5 })
    await page.mouse.up()
    await expect(viewer(page)).toContainText('2 of 4')
    await viewer(page).getByRole('button', { name: 'Close image viewer' }).click()
    await expect(viewer(page)).toBeHidden()
  })
})
