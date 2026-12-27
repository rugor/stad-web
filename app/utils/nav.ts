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
