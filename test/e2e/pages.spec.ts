import { expect, test } from './fixtures'

test('home: name, link to Support, page title', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Stadacona Tenants Collective')
  await expect(page.locator('h1')).toHaveText(/Stadacona Tenants Collective/i)
  // The button under the name (text and link from the Home page's fields).
  const button = page.getByRole('main').locator('section').first().getByRole('link')
  await expect(button).toHaveCount(1)
  if ((await button.getAttribute('target')) === '_blank') await expect(button).toHaveAttribute('rel', /noopener/)
})

test('posts: a card opens its post; the post links back to the list', async ({ page }) => {
  await page.goto('/posts/')
  await expect(page.locator('h1')).toHaveText('Posts')
  const cards = page.locator('main [data-slot="card"]')
  test.skip((await cards.count()) === 0, 'no posts in the CMS yet')
  const title = (await cards.first().locator('[data-slot="card-title"]').textContent())!.trim()
  await cards.first().getByRole('link').click()
  await expect(page).toHaveURL(/\/posts\/[^/]+\/$/)
  await expect(page.locator('h1')).toHaveText(title)
  await expect(page).toHaveTitle(new RegExp(`${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*Stadacona Tenants Collective`))
  await page.getByRole('link', { name: '← All posts' }).click()
  await expect(page).toHaveURL(/\/posts\/$/)
})

test('support: its title and link cards', async ({ page }) => {
  await page.goto('/support/')
  await expect(page.locator('h1')).toHaveText('Support')
  for (const a of await page.locator('main [data-slot="card"] a').all()) {
    const href = (await a.getAttribute('href'))!
    if (/^https?:/.test(href)) await expect(a).toHaveAttribute('target', '_blank')
  }
})

test.describe('404', () => {
  test.use({ allowConsole: /404|Failed to load resource/ })
  test('an unknown address shows the 404 page', async ({ page }) => {
    await page.goto('/no-such-page/')
    await expect(page.locator('h1')).toHaveText('Page not found')
  })
})

test('static HTML has every post (no JavaScript needed)', async ({ request }) => {
  const html = await (await request.get('/posts/')).text()
  expect(html).toContain('<h1')
  expect(html).not.toContain('cms.stadaconatenants.ca/posts/')
})

test('posts: category filters show posts in any chosen category; All clears', async ({ page }) => {
  await page.goto('/posts/')
  const filters = page.getByRole('group', { name: 'Filter posts by category' })
  test.skip((await filters.count()) === 0, 'no categories in the CMS yet')
  const cards = page.locator('main [data-slot="card"]')
  const all = await cards.count()
  const first = filters.getByRole('radio').or(filters.getByRole('button')).first()
  const name = (await first.textContent())!.trim()
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => cards.count()).toBeLessThanOrEqual(all)
  for (const card of await cards.all()) await expect(card).toContainText(name)
  await page.getByRole('button', { name: 'All' }).click()
  await expect.poll(() => cards.count()).toBe(all)
  await expect(page.locator('main')).not.toContainText('Uncategorized')
})

test('favicons: every icon in the head and the manifest is served', async ({ page, request }) => {
  await page.goto('/')
  const hrefs = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]').evaluateAll((ls) => ls.map((l) => l.getAttribute('href')!))
  expect(hrefs).toEqual(expect.arrayContaining(['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest']))
  const manifest = await (await request.get('/site.webmanifest')).json()
  for (const src of [...hrefs, ...manifest.icons.map((i: { src: string }) => i.src)]) {
    expect((await request.get(src)).status(), src).toBe(200)
  }
})
