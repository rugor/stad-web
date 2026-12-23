import { expect, test } from './fixtures'

test.describe('motion on', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('pages fade out and in; the new page starts at the top with its body class', async ({ page }) => {
    await page.goto('/')
    await page.evaluate(() => {
      const w = window as unknown as { seen: string[] }
      w.seen = []
      new MutationObserver((list) => {
        for (const m of list) {
          const c = (m.target as Element).className
          if (typeof c === 'string' && c.includes('page-fade')) w.seen.push(c)
        }
      }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true })
      window.scrollTo(0, 300)
    })
    await page.locator('footer').getByRole('link', { name: 'Support the collective' }).click()
    await expect(page).toHaveURL(/\/support\/$/)
    const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen.join(' '))
    await expect.poll(seen).toContain('page-fade-leave')
    await expect.poll(seen).toContain('page-fade-enter')
    await expect(page.locator('body')).toHaveClass(/support/)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('the fade lasts --fade-page', async ({ page }) => {
    await page.goto('/')
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fade-page').trim())).toMatch(/^0?\.35s$/)
  })
})
