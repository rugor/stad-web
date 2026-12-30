import { describe, expect, it } from 'vitest'
import { decodeContact, encodeContact } from '../../shared/utils/contact'

describe('contact email', () => {
  it('decodes what the CMS encodes (reversed, base64), and is not readable encoded', () => {
    const enc = encodeContact('hello@example.com')
    expect(enc).not.toContain('@')
    expect(enc).not.toContain('example')
    expect(decodeContact(enc)).toBe('hello@example.com')
  })
  it('gives nothing for junk', () => {
    expect(decodeContact('')).toBe('')
    expect(decodeContact('!!!')).toBe('')
    expect(decodeContact(btoa('not an email'))).toBe('')
  })
})
