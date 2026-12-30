import { describe, expect, it } from 'vitest'
import { newsletterSchema, subscribeErrorMessage } from '../../shared/utils/newsletter'

const check = (email: string) => newsletterSchema.safeParse({ email })

describe('newsletter form rules', () => {
  it('accepts a normal address (trimmed)', () => {
    const r = check('  name@example.com ')
    expect(r.success && r.data.email).toBe('name@example.com')
  })
  it('explains what is wrong', () => {
    expect(check('').error?.issues[0]?.message).toBe('Please enter your email address.')
    expect(check('not-an-email').error?.issues[0]?.message).toMatch(/valid email address/)
    expect(check(`${'a'.repeat(190)}@x.com`).error?.issues[0]?.message).toMatch(/too long/)
  })
  it('refuses spreadsheet-formula addresses, as the CMS does', () => {
    expect(check('=cmd@example.com').success).toBe(false)
  })
  it('turns CMS replies into messages', () => {
    expect(subscribeErrorMessage(429)).toMatch(/Too many tries/)
    expect(subscribeErrorMessage(500)).toMatch(/weren’t signed up/)
  })
})
