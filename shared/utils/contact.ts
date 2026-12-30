// The contact email, kept from scrapers: the CMS sends it encoded (reversed, then base64; see
// stad_hl_settings in fields.php), the built site only ever holds that, and ContactEmail.vue decodes
// it in the browser when a visitor clicks "Show email address".

/** The address from its encoded form, or '' if it doesn't decode to an email address. */
export function decodeContact(encoded: string): string {
  try {
    const email = [...atob(encoded)].reverse().join('')
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
  } catch {
    return ''
  }
}

/** The encoded form (as the CMS makes it); for tests and the build check. */
export const encodeContact = (email: string) => btoa([...email].reverse().join(''))
