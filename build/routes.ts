// Build-time route discovery: every page the static site must prerender.
// Runs in Node during `nuxt generate` (from nuxt.config.ts), not in the browser.

import { PAGE_SLUGS } from '../shared/cms/ids'

type Item = { id: number, slug: string, seo_noindex?: boolean }

async function fetchAll(cmsUrl: string, type: string): Promise<Item[]> {
  const items: Item[] = []
  for (let page = 1; ; page++) {
    const res = await fetch(`${cmsUrl}/wp-json/wp/v2/${type}?per_page=100&page=${page}&_fields=id,slug,seo_noindex&status=publish`)
    if (!res.ok) throw new Error(`Route discovery: ${type} page ${page} → HTTP ${res.status}`)
    items.push(...((await res.json()) as Item[]))
    const totalPages = Number(res.headers.get('x-wp-totalpages') ?? 1)
    if (page >= totalPages) break
  }
  return items
}

export const STATIC_ROUTES = ['/', '/posts/', '/support/', '/accessibility/']

// The public path of each CMS item. Home is "/"; any other page is /<slug>/.
const PATHS = {
  posts: (p: Item) => `/posts/${p.slug}/`,
  pages: (p: Item) => (p.slug === PAGE_SLUGS.home ? '/' : `/${p.slug}/`),
}

export interface SiteRoutes {
  routes: string[]
  /** Pages an editor hid from search engines in Yoast: robots noindex, not in the sitemap. */
  noindex: string[]
}

export async function discoverSite(cmsUrl: string): Promise<SiteRoutes> {
  const [posts, pages] = await Promise.all([fetchAll(cmsUrl, 'posts'), fetchAll(cmsUrl, 'pages')])
  const special = new Set<string>(Object.values(PAGE_SLUGS))
  const routes = [
    ...STATIC_ROUTES,
    ...posts.map(PATHS.posts),
    ...pages.filter((p) => !special.has(p.slug)).map(PATHS.pages),
  ]
  const noindex = [
    ...posts.filter((x) => x.seo_noindex).map(PATHS.posts),
    // Home stays indexable whatever its page says: it is the site's front door.
    ...pages.filter((x) => x.seo_noindex).map(PATHS.pages),
  ].filter((r) => r !== '/')
  return { routes: [...new Set(routes)], noindex }
}

export const discoverRoutes = async (cmsUrl: string) => (await discoverSite(cmsUrl)).routes
