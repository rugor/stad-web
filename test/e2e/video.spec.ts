import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Short videos (video.php, ImageGrid.vue, PostLightbox.vue, addContentVideos): a cover with
// blur-up and a play icon, like a photo; the viewer plays the clip on a tap, caption under it.
// Through /preview/ with a made-up CMS; the clip and its cover are tiny files in test/e2e/media.
test.use({ reducedMotion: 'no-preference' })

const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const UP = 'https://cms.stadaconatenants.ca/wp-content/uploads'
const LQIP = readFileSync('test/e2e/media/clip-cover.lqip.txt', 'utf8').trim()
const svg = (fill: string, w: number, h: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${fill}"/></svg>`)}`
const MEDIA = [
  { id: 31, alt_text: 'The courtyard', mime_type: 'image/jpeg', source_url: svg('#e6f1f6', 1200, 800), caption: { rendered: '' }, media_details: { width: 1200, height: 800, sizes: {} } },
  { id: 32, alt_text: 'Rally on Bute Street', mime_type: 'video/webm', source_url: `${UP}/clip.webm`, caption: { rendered: '<p>Rally, December 2026. (Video: STC)</p>\n' }, media_details: { width: 320, height: 180, length: 2 }, poster: { id: 33 } },
  { id: 33, alt_text: '', mime_type: 'image/jpeg', source_url: `${UP}/clip-cover.jpg`, caption: { rendered: '' }, media_details: { width: 320, height: 180, sizes: {} }, lqip: LQIP },
]
const PAGE = {
  id: 50, slug: 'images', date: '2026-12-30T10:00:00', modified: '2026-12-30T10:00:00',
  title: { rendered: 'Images' }, content: { rendered: '' }, excerpt: { rendered: '' },
  fields: { image_rows: [{ label: 'Photos', images: [31] }, { label: 'Rally videos', images: false, videos: [{ video: 32 }] }] },
}
const POST = {
  id: 41, slug: 'rally', date: '2026-12-20T10:00:00', modified: '2026-12-20T10:00:00', featured_image: null, fields: {},
  title: { rendered: 'Our rally' }, excerpt: { rendered: '' },
  content: { rendered: `<p>We marched.</p><figure class="wp-block-video"><video controls src="${UP}/clip.webm"></video><figcaption class="wp-element-caption">Bute Street</figcaption></figure>` },
}

/** Serves the made-up CMS; the cover is held until `release()` so the blur stage can be seen. */
async function mock(page: Page, item: object) {
  let release!: () => void
  const released = new Promise<void>((r) => (release = r))
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(item) }))
  await page.route(/\/wp-json\/wp\/v2\/media/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(MEDIA) }))
  await page.route(`${UP}/clip-cover.jpg`, async (r) => {
    await Promise.race([released, new Promise((res) => setTimeout(res, 10_000))])
    await r.fulfill({ status: 200, contentType: 'image/jpeg', body: readFileSync('test/e2e/media/clip-cover.jpg') })
  })
  await page.route(`${UP}/clip.webm`, (r) => r.fulfill({ status: 200, contentType: 'video/webm', body: readFileSync('test/e2e/media/clip.webm') }))
  return release
}
const preview = (type: string, id: number) => `/preview/?type=${type}&id=${id}&exp=9999999999&sig=${'a'.repeat(64)}`

async function expectCoverBlursUp(wrap: ReturnType<Page['locator']>, release: () => void) {
  const blur = wrap.locator('.lqip-wrap')
  await expect(blur).toHaveCSS('background-image', /^url\("data:image\/svg\+xml/)
  await expect(blur.locator('img.lqip')).toHaveCSS('opacity', '0')
  release()
  await expect(blur.locator('img.lqip')).toHaveClass(/lqip-loaded/)
  await expect(blur.locator('img.lqip')).toHaveCSS('opacity', '1')
}

test('Images page: a video tile is its cover (blur-up) with a play icon, at the video\'s shape', async ({ page }) => {
  const release = await mock(page, PAGE)
  await page.goto(preview('page', 50), { waitUntil: 'domcontentloaded' })
  const tile = page.locator('.image-grid .video-wrap')
  await expect(tile).toHaveCount(1)
  await expectCoverBlursUp(tile, release)
  const box = (await tile.boundingBox())!
  expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.03)
  expect(await tile.evaluate((el) => getComputedStyle(el, '::after').backgroundImage)).toMatch(/svg/) // the play icon
})

test('the viewer: cover first, caption under it; Play starts the clip; moving on stops it', async ({ page }) => {
  const release = await mock(page, PAGE)
  release()
  await page.goto(preview('page', 50))
  await page.getByRole('button', { name: /^Play video 2 of 2 full screen/ }).click()
  const viewer = page.locator('dialog.lightbox')
  await expect(viewer).toBeVisible()
  await expect(viewer.locator('.caption.current')).toHaveText('Rally, December 2026. (Video: STC)')
  const frame = viewer.locator('.frame')
  await expect(frame.locator('img.lqip')).toHaveClass(/lqip-loaded/)
  await expect(frame.locator('video')).toHaveCount(0) // nothing plays by itself
  // The frame has the video's shape and fits the screen; the caption is under it.
  const f = (await frame.boundingBox())!
  expect(Math.abs(f.width / f.height - 16 / 9)).toBeLessThan(0.03)
  expect(f.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  expect((await viewer.locator('.caption.current').boundingBox())!.y).toBeGreaterThanOrEqual(f.y + f.height)
  await viewer.getByRole('button', { name: 'Play video: Rally on Bute Street' }).click()
  const video = frame.locator('video')
  await expect(video).toHaveAttribute('controls', '')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0)).toBe(true)
  // Next: the video is gone (stopped), the photo shows; back: the cover again, not playing.
  await viewer.getByRole('button', { name: 'Next' }).click()
  await expect(viewer.locator('video')).toHaveCount(0)
  await viewer.getByRole('button', { name: 'Previous' }).click()
  await expect(viewer.getByRole('button', { name: /^Play video/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

test('a Video block in a post: cover with blur-up and play icon in the text; opens in the viewer', async ({ page }) => {
  const release = await mock(page, POST)
  await page.goto(preview('post', 41), { waitUntil: 'domcontentloaded' }) // not 'load': that waits for the held cover
  const wrap = page.locator('.wp-block-video .video-wrap')
  await expect(wrap).toBeVisible()
  await expect(page.locator('.wp-block-video video')).toHaveCount(0)
  await expect(page.locator('.wp-block-video figcaption')).toHaveText('Bute Street')
  await expectCoverBlursUp(wrap, release)
  await page.getByRole('button', { name: /^Play video 1 of 1 full screen/ }).click()
  const viewer = page.locator('dialog.lightbox')
  await expect(viewer.locator('.caption.current')).toHaveText('Bute Street')
  await viewer.getByRole('button', { name: /^Play video/ }).click()
  await expect.poll(() => viewer.locator('video').evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true)
})
