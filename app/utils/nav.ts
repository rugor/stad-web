// The site menu comes from WordPress → Site settings → Menu (useSettings().menu; Home, Posts,
// Support when empty). Which item is current:

/** Home only on "/"; a section also on its own pages (a post marks Posts). */
export const isNavActive = (to: string, path: string) => {
  const p = path.replace(/\/?$/, '/')
  return to === '/' ? p === '/' : p.startsWith(to)
}

/** "December 23, 2026" from a WordPress date. */
export const formatDate = (date: string) =>
  new Date(`${date.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })

const ACCESSIBILITY = { label: 'Accessibility', to: '/accessibility/' }
/**
 * The "More" pages (header chevron, phone menu, footer): Site settings → Footer links, then the
 * Accessibility page (a WordPress page, slug "accessibility"), which is always listed.
 */
export const morePages = (footer: { label: string, to: string }[]) =>
  footer.some((p) => p.to === ACCESSIBILITY.to) ? footer : [...footer, ACCESSIBILITY]
