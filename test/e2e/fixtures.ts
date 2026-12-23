import { test as base, expect } from '@playwright/test'

/**
 * Fails any test whose page logs a console error or throws, except messages a test
 * explicitly expects via `test.use({ allowConsole: /…/ })`.
 */
export const test = base.extend<{ consoleErrors: string[], allowConsole: RegExp | null }>({
  allowConsole: [null, { option: true }],
  consoleErrors: [async ({ page, allowConsole }, use) => {
    const errors: string[] = []
    const allowed = (t: string) => !!allowConsole?.test(t)
    page.on('console', (m) => m.type() === 'error' && !allowed(m.text()) && errors.push(m.text()))
    page.on('pageerror', (e) => !allowed(String(e)) && errors.push(String(e)))
    await use(errors)
    expect(errors, 'console errors').toEqual([])
  }, { auto: true }],
})

export { expect }
