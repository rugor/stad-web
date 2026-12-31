import { readdirSync, readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// Blur-up (BlurImg.vue, the <head> script in app.vue, main.css): every CMS photo first shows its
// tiny blurred placeholder (made by the CMS, `wp stad lqip`), then the full photo fades in over it
// once it has loaded. Photos are held back here so the placeholder stage can be checked. Runs on
// the real build: a post with a featured image, from .output/public.
test.use({ reducedMotion: 'no-preference' })

const OUT = '.output/public/posts'
const post = readdirSync(OUT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .find((slug) => readFileSync(`${OUT}/${slug}/index.html`, 'utf8').includes('post-featured'))

/** Hold every CMS photo (or the files matching `match`) until released (or 10 s). */
async function holdPhotos(page: Page, match: RegExp = /\/wp-content\/uploads\//) {
  let release!: () => void
  const released = new Promise<void>((r) => (release = r))
  await page.route(match, async (route) => {
    await Promise.race([released, new Promise((r) => setTimeout(r, 10_000))])
    await route.continue()
  })
  return release
}

async function expectBlurThenPhoto(page: Page, release: () => void, scope = '.post-featured') {
  const wrap = page.locator(`${scope} .lqip-wrap`).first()
  const img = wrap.locator('img.lqip')
  // Loading: the placeholder is the wrapper's background; the photo is invisible.
  await expect(wrap).toHaveCSS('background-image', /^url\("data:image\/(svg\+xml|webp)/)
  await expect(img).not.toHaveClass(/lqip-loaded/)
  await expect(img).toHaveCSS('opacity', '0')
  await expect(img).toHaveCSS('transition-duration', '0.5s')
  release()
  // Loaded: marked, and fully shown after the fade.
  await expect(img).toHaveClass(/lqip-loaded/)
  await expect(img).toHaveCSS('opacity', '1')
  expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
}

test.describe('blur-up', () => {
  test.skip(!post, 'no post with a featured image in the build')

  test('opening a post: blurred placeholder first, then the photo fades in over it', async ({ page }) => {
    const release = await holdPhotos(page)
    await page.goto(`/posts/${post}/`, { waitUntil: 'domcontentloaded' }) // not 'load': that waits for the photo
    await expectBlurThenPhoto(page, release)
  })

  test('in-site navigation from Posts: same, and every CMS photo on Posts has a placeholder', async ({ page }) => {
    await page.goto('/posts/')
    expect(await page.locator('img[src*="/wp-content/uploads/"]').count()).toBeGreaterThan(0)
    expect(await page.locator('img[src*="/wp-content/uploads/"]:not(.lqip)').count()).toBe(0)
    const release = await holdPhotos(page)
    // A fresh photo URL is needed (the list's photo is cached): the post page asks for its larger size.
    await page.locator(`a[href="/posts/${post}/"]`).first().click()
    await expect(page).toHaveURL(new RegExp(`/posts/${post}/$`))
    const img = page.locator('.post-featured img.lqip')
    await expect(img).toBeVisible()
    if (await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)) {
      release() // served from the cache: the head script marks it straight away
      await expect(img).toHaveClass(/lqip-loaded/)
      await expect(img).toHaveCSS('opacity', '1')
    } else {
      await expectBlurThenPhoto(page, release)
    }
  })

  // Consistency: site files shown like photos (the window illustration) blur up the same way.
  test('Home: the window illustration blurs up like every photo', async ({ page }) => {
    const release = await holdPhotos(page, /\/window-heart\.webp/)
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expectBlurThenPhoto(page, release, 'main')
  })
})
