import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// The CMS is never contacted: its responses are made up here.
const json = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'x-wp-totalpages': '1' }
const DRAFT = {
  id: 41,
  slug: 'our-letter',
  date: '2026-12-20T10:00:00',
  modified: '2026-12-20T10:00:00',
  title: { rendered: 'DRAFT: Our letter to the developer' },
  content: { rendered: '<p>We, the tenants of Stadacona, ask for a meeting.</p>' },
  excerpt: { rendered: '' },
  featured_image: null,
  fields: {},
}

async function mockCms(page: Page, preview: object | number) {
  const seen: string[] = []
  await page.route(/\/wp-json\/stad\/v1\/preview/, (r) => {
    seen.push(r.request().url())
    return typeof preview === 'number'
      ? r.fulfill({ status: preview, headers: json, body: '{"code":"stad_preview_invalid"}' })
      : r.fulfill({ status: 200, headers: json, body: JSON.stringify(preview) })
  })
  await page.route(/\/wp-json\/wp\/v2\/media/, (r) => r.fulfill({ status: 200, headers: json, body: '[]' }))
  return seen
}

const link = (type: string, id: number) => `/preview/?type=${type}&id=${id}&exp=9999999999&sig=${'a'.repeat(64)}`

test.describe('preview', () => {
  test('a post draft shows with the real post layout', async ({ page }) => {
    const seen = await mockCms(page, DRAFT)
    await page.goto(link('post', 41))
    await expect(page.getByRole('status').filter({ hasText: 'Preview — not published' })).toBeVisible()
    await expect(page.locator('h1')).toHaveText('DRAFT: Our letter to the developer')
    await expect(page.locator('article')).toContainText('ask for a meeting')
    expect(seen).toHaveLength(1)
    expect(new URL(seen[0]!).searchParams.get('sig')).toBe('a'.repeat(64))
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })

  test('the Support page draft shows its link cards', async ({ page }) => {
    await mockCms(page, { ...DRAFT, id: 7, slug: 'support', title: { rendered: 'Support' }, fields: { support_links: [{ label: 'Sign the petition', url: 'https://example.org/petition', description: 'Tell the city to protect tenants' }] } })
    await page.goto(link('page', 7))
    await expect(page.locator('h1')).toHaveText('Support')
    await expect(page.getByRole('link', { name: 'Sign the petition' })).toHaveAttribute('href', 'https://example.org/petition')
  })


  test('without a link: how to preview', async ({ page }) => {
    await page.goto('/preview/')
    await expect(page.getByText('This page shows drafts from WordPress.')).toBeVisible()
  })
})

test.describe('preview errors', () => {
  test.use({ allowConsole: /403|Failed to load resource/ })
  test('an expired link says so', async ({ page }) => {
    await mockCms(page, 403)
    await page.goto(link('post', 41))
    await expect(page.getByText('This preview link has expired or is invalid.')).toBeVisible()
  })
})
