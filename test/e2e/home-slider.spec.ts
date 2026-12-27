import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The Home slider (HomeHero.vue): the intro, then the building's photos from Home → "Slides".
// Shown through /preview/ with a made-up CMS response, so it doesn't depend on WordPress; the
// real Home (no slides yet) is covered by the other tests and must look as before.
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const svg = (fill: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="100%" height="100%" fill="${fill}"/></svg>`)}`
const media = (id: number, fill: string, alt: string, caption = '') => ({
  id, alt_text: alt, mime_type: 'image/jpeg', source_url: svg(fill),
  caption: { rendered: caption ? `<p>${caption}</p>\n` : '' },
  media_details: { width: 1600, height: 1000, sizes: {} },
})
const MEDIA = [media(11, '#5c544d', 'The front of the Stadacona', 'The Stadacona in 2026. (Photo: STC)'), media(12, '#e6f1f6', 'The courtyard'), media(13, '#111111', 'The entrance')]
const HOME = {
  id: 2, slug: 'home', date: '2026-12-20T10:00:00', modified: '2026-12-20T10:00:00',
  title: { rendered: 'Home' }, content: { rendered: '' }, excerpt: { rendered: '' },
  fields: { tagline: 'Tenants organizing together.', cta_label: 'Sign petition', cta_url: '', cta_new_tab: false, hero_slides: [11, 12, 13] },
}

async function openHome(page: Page) {
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(HOME) }))
  await page.route(/\/wp-json\/wp\/v2\/media/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(MEDIA) }))
  await page.goto(`/preview/?type=page&id=2&exp=9999999999&sig=${'a'.repeat(64)}`)
  const slider = page.getByRole('region', { name: 'Introduction and photos of the building' })
  await expect(slider.locator('.flickity-enabled')).toBeVisible()
  return slider
}
const dot = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Slide ${n} of 4`) })

test.describe('home slider', () => {
  test('starts on the intro (name, button, illustration); the neighbours peek in at both edges behind a fade', async ({ page }) => {
    const slider = await openHome(page)
    await expect(page.locator('h1')).toHaveText('Stadacona Tenants Collective')
    await expect(slider.getByRole('link', { name: 'Sign petition' })).toHaveAttribute('href', '/support/')
    await expect(dot(page, 1)).toHaveAttribute('aria-current', 'true')
    const vw = page.viewportSize()!.width
    // wrapAround: the last photo on the left, the first photo on the right, each partly on screen.
    const boxes = await slider.locator('.slide').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right })))
    expect(boxes.some((b) => b.right > 0 && b.left < 0)).toBe(true)
    expect(boxes.some((b) => b.left < vw && b.right > vw)).toBe(true)
    // The fades: solid orange at the screen edge, transparent towards the middle.
    const edges = slider.locator('.edge')
    await expect(edges).toHaveCount(2)
    // …covering only the strip beside the current slide, never the slide itself.
    const current = (await slider.locator('.slide.is-selected').boundingBox())!
    expect((await edges.first().boundingBox())!.width).toBeLessThanOrEqual(current.x + 1)
    await expect(edges.first()).toHaveCSS('background-image', /linear-gradient\(to right.*rgb\(189, 55, 16\)/)
  })

  test('arrows, dots and keys move it, wrapping around; photos show their caption', async ({ page }) => {
    const slider = await openHome(page)
    await page.getByRole('button', { name: 'Next slide' }).click()
    await expect(dot(page, 2)).toHaveAttribute('aria-current', 'true')
    await expect(slider.locator('.slide.is-selected figcaption')).toHaveText('The Stadacona in 2026. (Photo: STC)')
    await expect(slider.locator('.slide.is-selected img')).toHaveAttribute('alt', 'The front of the Stadacona')
    await dot(page, 4).click()
    await expect(dot(page, 4)).toHaveAttribute('aria-current', 'true')
    await page.getByRole('button', { name: 'Next slide' }).click()
    await expect(dot(page, 1)).toHaveAttribute('aria-current', 'true')
    await page.getByRole('button', { name: 'Previous slide' }).click()
    await expect(dot(page, 4)).toHaveAttribute('aria-current', 'true')
    await slider.locator('.flickity-enabled').focus()
    await page.keyboard.press('ArrowRight')
    await expect(dot(page, 1)).toHaveAttribute('aria-current', 'true')
  })
})

test('without slides, Home is the plain hero (no slider)', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('Stadacona Tenants Collective')
  await expect(page.locator('.home-slider')).toHaveCount(0)
})
