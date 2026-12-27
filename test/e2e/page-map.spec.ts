import { expect, test } from './fixtures'

// The map of our buildings (BuildingsMap → PropertiesMap) on a page with "Show the map" on, shown
// through /preview/ with a made-up CMS response. Tiles are answered with a blank image, so the
// test never calls openstreetmap.org.
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64')
const page = (show: boolean) => ({
  id: 41, slug: 'about', date: '2026-12-27T10:00:00', modified: '2026-12-27T10:00:00',
  title: { rendered: 'About' }, content: { rendered: '<p>Who we are.</p>' }, excerpt: { rendered: '' }, fields: { show_map: show },
})
const open = async (p: import('@playwright/test').Page, show: boolean) => {
  await p.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
  await p.route(/\/wp-json\/stad\/v1\/preview/, (r) => r.fulfill({ status: 200, headers: json, body: JSON.stringify(page(show)) }))
  await p.goto(`/preview/?type=page&id=41&exp=9999999999&sig=${'a'.repeat(64)}`)
  await expect(p.locator('h1')).toHaveText('About')
}

test('a page with "Show the map" on has the map under its heading: dashed outline, OpenStreetMap credit, no wheel zoom', async ({ page: p }) => {
  await open(p, true)
  const map = p.getByRole('region', { name: /^Map: 601 \(Stadacona\) and 647 Bute Street/ })
  await expect(map).toBeVisible()
  const h1 = (await p.locator('h1').boundingBox())!
  const box = (await map.boundingBox())!
  expect(box.y).toBeGreaterThan(h1.y + h1.height - 1)
  expect(box.y).toBeLessThan((await p.getByText('Who we are.').boundingBox())!.y)
  const outline = map.locator('path').first()
  await expect(outline).toHaveAttribute('stroke-dasharray', '8 6')
  await expect(outline).toHaveAttribute('stroke', '#bd3710')
  await expect(map.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible()
  // The key under the map (not on it, so the address labels stay readable).
  const label = p.locator('.properties-map .map-label')
  await expect(label).toHaveText('Proposed Development Site')
  await expect(label).toHaveCSS('font-family', /GT Maru/)
  expect((await label.boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height)
  await expect(map.locator('.leaflet-tooltip')).toHaveCount(0)
  const z = await map.locator('.leaflet-map-pane').evaluate((e) => e.style.transform)
  await map.hover()
  await p.mouse.wheel(0, 300)
  expect(await map.locator('.leaflet-map-pane').evaluate((e) => e.style.transform)).toBe(z)
})

test('with "Show the map" off there is no map', async ({ page: p }) => {
  await open(p, false)
  await expect(p.locator('.properties-map')).toHaveCount(0)
})
