// CMS loaders: fetch from the WordPress REST API and normalize.
// Used at build time by pages (via app/composables/useContent.ts). Every loader is memoized
// per process, so a full static build makes a handful of requests instead of hundreds.

import type { Adjacent, Category, HeroSlide, PageDetail, PostDetail, PostSummary, SiteSettings, SupportLink, WpCategory, WpFields, WpMedia, WpPage, WpPost } from '../types/wp'
import type { SearchBodies, SearchDoc } from '../utils/search'
import { PAGE_SLUGS as SLUGS } from './ids'
import { addContentPlaceholders, addContentVideos, contentImageSizes, decodeEntities, describe, mapHost, SITE_URL, toImg, toPlainText, toVideo, videoCover, yoastSeo } from '../utils/normalize'

const memo = new Map<string, Promise<unknown>>()
// `npm run dev` runs for hours: keep answers for a few seconds only, so content published in
// WordPress shows on the next reload. A build (one process, minutes) keeps them throughout.
const DEV = process.env.NODE_ENV === 'development'
const DEV_TTL = 5000
const born = new Map<string, number>()
function once<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (DEV && memo.has(key) && Date.now() - (born.get(key) ?? 0) > DEV_TTL) memo.delete(key)
  if (!memo.has(key)) {
    born.set(key, Date.now())
    const p = fn().catch((e) => {
      memo.delete(key) // don't cache failures
      throw e
    })
    memo.set(key, p)
  }
  return memo.get(key) as Promise<T>
}
/** For tests. */
export function clearCmsCache() {
  memo.clear()
}

const api = (cmsUrl: string) => `${cmsUrl.replace(/\/$/, '')}/wp-json/wp/v2`

/** Fetch every item of a collection, following X-WP-TotalPages. */
export async function fetchAll<T>(cmsUrl: string, type: string, query: Record<string, string | number> = {}): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; ; page++) {
    const res = await $fetch.raw<T[]>(`${api(cmsUrl)}/${type}`, { query: { per_page: 100, page, ...query } })
    out.push(...(res._data ?? []))
    const total = Number(res.headers.get('x-wp-totalpages') ?? 1)
    if (page >= total) break
  }
  return out
}

export { HOME_POSTS, PAGE_SLUGS, PER_PAGE } from './ids'

// ---------- raw collections (memoized) ----------

export const ITEM_FIELDS = 'id,slug,date,modified,title,content,excerpt,featured_image,fields,yoast_head_json,seo_noindex'
const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date)
export const fieldsOf = (x: { fields?: WpFields | unknown[] }): WpFields => (x.fields && !Array.isArray(x.fields) ? x.fields : {})

const rawPosts = (cmsUrl: string) =>
  once(`posts:${cmsUrl}`, async () => (await fetchAll<WpPost>(cmsUrl, 'posts', { _fields: `${ITEM_FIELDS},categories` })).sort(byDateDesc))

/** WordPress's default category: posts nobody filed. Never a filter. */
const UNCATEGORIZED = 'uncategorized'

/**
 * Categories that have posts, in name order (WordPress's own order in the admin), without
 * "Uncategorized". These are the Posts page's filters.
 */
export const loadCategories = (cmsUrl: string) =>
  once(`categories:${cmsUrl}`, async (): Promise<Category[]> =>
    (await fetchAll<WpCategory>(cmsUrl, 'categories', { _fields: 'id,slug,name,count', orderby: 'name', order: 'asc' }))
      .filter((c) => c.count > 0 && c.slug !== UNCATEGORIZED)
      .map((c) => ({ slug: c.slug, name: decodeEntities(c.name) })))

const categoryMap = (cmsUrl: string) =>
  once(`categoryMap:${cmsUrl}`, async () => {
    const list = await fetchAll<WpCategory>(cmsUrl, 'categories', { _fields: 'id,slug,name,count' })
    return new Map(list.filter((c) => c.slug !== UNCATEGORIZED).map((c) => [c.id, { slug: c.slug, name: decodeEntities(c.name) }]))
  })
const rawPages = (cmsUrl: string) =>
  once(`pages:${cmsUrl}`, () => fetchAll<WpPage>(cmsUrl, 'pages', { _fields: ITEM_FIELDS }))

export const MEDIA_FIELDS = 'id,alt_text,caption,media_details,source_url,mime_type,lqip,poster,web_src'

/** All media once → id → record. */
const mediaMap = (cmsUrl: string) =>
  once(`media:${cmsUrl}`, async () => {
    const list = await fetchAll<WpMedia>(cmsUrl, 'media', { _fields: MEDIA_FIELDS })
    return new Map(list.map((m) => [m.id, m]))
  })

/**
 * What turning one raw item into page data needs besides the item itself. The build passes
 * all media; a preview passes only what that one draft needs (shared/cms/preview.ts).
 */
export interface Lookups {
  /** Media by ID (featured images, image fields, images inside body text). */
  media: Map<number, WpMedia>
  /** Categories by ID ("Uncategorized" left out). */
  categories: Map<number, Category>
}

export const buildLookups = (cmsUrl: string) =>
  once(`lookups:${cmsUrl}`, async (): Promise<Lookups> => {
    const [media, categories] = await Promise.all([mediaMap(cmsUrl), categoryMap(cmsUrl)])
    return { media, categories }
  })

/** Body HTML: CMS links → public site, blurred placeholders around WordPress images, video covers. */
export function contentHtml(html: string | undefined, cmsUrl: string, lk: Lookups): string {
  return addContentVideos(addContentPlaceholders(contentImageSizes(mapHost(html ?? '', cmsUrl)), lk.media), lk.media, cmsUrl)
}

/** A link from the CMS: a path for links within the site, else the full URL. */
export function siteLink(url: string, cmsUrl: string): { to: string, external: boolean } {
  const mapped = mapHost(url.trim(), cmsUrl)
  if (mapped === SITE_URL || mapped.startsWith(`${SITE_URL}/`)) {
    const u = new URL(mapped)
    const path = /\.[a-z0-9]+$/i.test(u.pathname) ? u.pathname : u.pathname.replace(/\/?$/, '/')
    return { to: `${path}${u.search}${u.hash}`, external: false }
  }
  if (mapped.startsWith('/')) return { to: mapped, external: false }
  return { to: mapped, external: true }
}

// ---------- posts ----------

const postPath = (slug: string) => `/posts/${slug}/`

/** A Media Library caption as inline HTML (WordPress wraps it in one <p>). */
const captionHtml = (media: WpMedia | undefined, cmsUrl: string) =>
  mapHost((media?.caption?.rendered ?? '').trim().replace(/^<p>([\s\S]*)<\/p>$/, '$1').trim(), cmsUrl)

/**
 * Photos (and, with `videos`, short video clips: their cover image + the video) by ID, in order,
 * each with its caption; missing items are skipped.
 */
export function photos(ids: number[], cmsUrl: string, lk: Lookups, videos = false): HeroSlide[] {
  return ids.flatMap((id) => {
    const media = lk.media.get(id)
    const video = toVideo(media, cmsUrl)
    if (video) {
      return videos && media ? [{ img: videoCover(video, media, media.poster ? lk.media.get(media.poster.id) : undefined, cmsUrl), captionHtml: captionHtml(media, cmsUrl), video }] : []
    }
    const img = toImg(media, cmsUrl)
    return img ? [{ img, captionHtml: captionHtml(media, cmsUrl) }] : []
  })
}

/** Home slider photos, in the gallery's order. */
export function heroSlides(f: WpFields, cmsUrl: string, lk: Lookups): HeroSlide[] {
  return photos(Array.isArray(f.hero_slides) ? f.hero_slides.map(Number).filter(Boolean) : [], cmsUrl, lk)
}

/** Image rows' photo and video IDs, row 1 first; in each row its photos, then its videos (an item in two rows shows once). */
export function galleryIds(f: WpFields): number[] {
  const rows = Array.isArray(f.image_rows) ? f.image_rows : []
  return [...new Set(rows.flatMap((r) => [
    ...(Array.isArray(r?.images) ? r.images.map(Number) : []),
    ...(Array.isArray(r?.videos) ? r.videos.map((v) => Number(v?.video)) : []),
  ].filter(Boolean)))]
}

export function postDetail(p: WpPost, cmsUrl: string, lk: Lookups): PostDetail {
  const title = decodeEntities(p.title.rendered)
  const html = contentHtml(p.content?.rendered, cmsUrl, lk)
  const media = p.featured_image ? lk.media.get(p.featured_image.id) : undefined
  // WordPress hides media attached to an unpublished post (e.g. uploaded to a draft, then used
  // on another post): fall back to the post's own featured_image field (no srcset or blur).
  const fi = p.featured_image
  const image = toImg(media, cmsUrl, media?.alt_text || title)
    ?? (fi?.url ? { src: mapHost(fi.url, cmsUrl), srcset: '', width: fi.width, height: fi.height, alt: fi.alt || title } : null)
  // WordPress wraps captions in one <p>; keep the inner HTML (links, emphasis) for a <figcaption>.
  const imageCaptionHtml = captionHtml(media, cmsUrl)
  // WordPress's automatic excerpt ends with "[…]"; a written one is used as it is.
  const excerpt = toPlainText(p.excerpt?.rendered ?? '').replace(/\s*\[(?:…|&hellip;|\.\.\.)\]\s*$/, '…') || describe(html, 200)
  const categories = (p.categories ?? []).map((id) => lk.categories.get(id)).filter((c): c is Category => !!c)
    .sort((a, b) => a.name.localeCompare(b.name))
  return {
    id: p.id,
    slug: p.slug,
    title,
    date: p.date,
    categories,
    excerpt,
    image,
    imageCaptionHtml,
    contentHtml: html,
    seo: yoastSeo({ title, description: describe(excerpt || html) || title, image: image?.src ?? null }, p.yoast_head_json, p.seo_noindex, postPath(p.slug), cmsUrl),
    older: null,
    newer: null,
  }
}

/** All posts, newest first, with the links to the older and newer post. */
export const loadPosts = (cmsUrl: string) =>
  once(`posts:list:${cmsUrl}`, async (): Promise<PostDetail[]> => {
    const [posts, lk] = await Promise.all([rawPosts(cmsUrl), buildLookups(cmsUrl)])
    const items = posts.map((p) => postDetail(p, cmsUrl, lk))
    const pick = (x?: PostDetail): Adjacent | null => (x ? { slug: x.slug, title: x.title } : null)
    return items.map((n, i) => ({ ...n, older: pick(items[i + 1]), newer: pick(items[i - 1]) }))
  })

/** Posts for lists: no body text, so list pages stay small. */
export const loadPostSummaries = (cmsUrl: string) =>
  once(`posts:summaries:${cmsUrl}`, async (): Promise<PostSummary[]> =>
    (await loadPosts(cmsUrl)).map(({ id, slug, title, date, categories, excerpt, image }) => ({ id, slug, title, date, categories, excerpt, image })))

export async function loadPost(cmsUrl: string, slug: string): Promise<PostDetail | null> {
  return (await loadPosts(cmsUrl)).find((x) => x.slug === slug) ?? null
}

// ---------- pages ----------

export const DEFAULT_CTA = { label: 'Sign petition', to: '/support/' } as const

function supportLinks(f: WpFields, cmsUrl: string): SupportLink[] {
  const rows = Array.isArray(f.support_links) ? f.support_links : []
  return rows
    .filter((r) => r?.url && r?.label)
    .map((r) => {
      const { to, external } = siteLink(r.url!, cmsUrl)
      return { label: r.label!.trim(), url: to, description: (r.description ?? '').trim(), external }
    })
}

export const DEFAULT_ASKS_HEADING = 'What we\u2019re asking Council'

/** Home's "What we're asking Council" cards; null when turned off or there are none. */
function councilAsks(f: WpFields): PageDetail['asks'] {
  const off = f.council_show === false || f.council_show === 0 || f.council_show === '0' || f.council_show === ''
  const items = (Array.isArray(f.council_asks) ? f.council_asks : [])
    .map((r) => ({ title: (r?.title ?? '').trim(), text: (r?.text ?? '').trim() }))
    .filter((r) => r.title)
  if (off || !items.length) return null
  return { heading: (f.council_heading ?? '').trim() || DEFAULT_ASKS_HEADING, items }
}

export function pageDetail(p: WpPage, cmsUrl: string, lk: Lookups): PageDetail {
  const title = decodeEntities(p.title.rendered)
  const html = contentHtml(p.content?.rendered, cmsUrl, lk)
  const f = fieldsOf(p)
  const heroId = typeof f.hero_image === 'number' ? f.hero_image : Number(f.hero_image) || 0
  const hero = heroId ? toImg(lk.media.get(heroId), cmsUrl) : null
  // Home's button: the editor's text and link, or "Sign petition" → Support.
  const url = (f.cta_url ?? '').trim()
  const cta = {
    label: (f.cta_label ?? '').trim() || DEFAULT_CTA.label,
    ...(url ? siteLink(url, cmsUrl) : { to: DEFAULT_CTA.to, external: false }),
    newTab: !!f.cta_new_tab && f.cta_new_tab !== '0',
  }
  const tagline = (f.tagline ?? '').trim()
  const path = p.slug === 'home' ? '/' : `/${p.slug}/`
  return {
    id: p.id,
    slug: p.slug,
    title,
    contentHtml: html,
    tagline,
    hero,
    showMap: !!f.show_map && f.show_map !== '0',
    slides: heroSlides(f, cmsUrl, lk),
    gallery: photos(galleryIds(f), cmsUrl, lk, true),
    cta,
    links: supportLinks(f, cmsUrl),
    asks: councilAsks(f),
    seo: yoastSeo({ title, description: describe(`${tagline} ${html}`) || title, image: hero?.src ?? null }, p.yoast_head_json, p.seo_noindex, path, cmsUrl),
  }
}

export async function loadPage(cmsUrl: string, slug: string): Promise<PageDetail | null> {
  const p = (await rawPages(cmsUrl)).find((x) => x.slug === slug)
  return p ? pageDetail(p, cmsUrl, await buildLookups(cmsUrl)) : null
}

// ---------- site settings ----------

export const DEFAULT_SETTINGS: SiteSettings = {
  menu: [
    { label: 'Home', to: '/' },
    { label: 'Posts', to: '/posts/' },
    { label: 'Support', to: '/support/' },
  ],
  footer: [],
  contact: '',
  instagram: { label: '@stadacona.tenants.collective', url: 'https://www.instagram.com/stadacona.tenants.collective/' },
  tiktok: null,
}

const httpUrl = (v: unknown) => (typeof v === 'string' && /^https?:\/\//.test(v.trim()) ? v.trim() : '')

/** Site settings (footer, phone menu). A missing value gets its default. */
export function siteSettings(raw: Partial<SiteSettings> | null | undefined): SiteSettings {
  const ig = raw?.instagram
  const url = typeof ig?.url === 'string' && /^https?:\/\//.test(ig.url.trim()) ? ig.url.trim() : DEFAULT_SETTINGS.instagram.url
  const label = typeof ig?.label === 'string' && ig.label.trim() ? ig.label.trim() : DEFAULT_SETTINGS.instagram.label
  const tt = raw?.tiktok
  const ttUrl = httpUrl(tt?.url)
  // No text entered: the handle from the link (tiktok.com/@name → @name).
  const ttLabel = (typeof tt?.label === 'string' && tt.label.trim()) || ttUrl.match(/\/(@[^/?#]+)/)?.[1] || 'TikTok'
  // The menu and footer links: site paths only ("/", "/about/"), each with its text.
  const pages = (list: unknown) => (Array.isArray(list) ? list : [])
    .map((m: { label?: unknown, path?: unknown }) => ({ label: typeof m?.label === 'string' ? m.label.trim() : '', to: typeof m?.path === 'string' ? m.path.trim() : '' }))
    .filter((m) => m.label && /^\/(?:[\w-]+\/)*$/.test(m.to))
  const r = raw as { menu?: unknown, footer?: unknown, contact?: unknown } | null | undefined
  const contact = r?.contact
  const menu = pages(r?.menu)
  return {
    menu: menu.length ? menu : DEFAULT_SETTINGS.menu,
    footer: pages(r?.footer),
    contact: typeof contact === 'string' && /^[A-Za-z0-9+/=]{4,400}$/.test(contact) ? contact : '', // encoded, never plain
    instagram: { label, url },
    tiktok: ttUrl ? { label: ttLabel, url: ttUrl } : null,
  }
}

/** Defaults only while the CMS has no settings route yet (404); any other failure fails the build. */
export const loadSettings = (cmsUrl: string) =>
  once(`settings:${cmsUrl}`, async () => {
    const raw = await $fetch<Partial<SiteSettings>>(`${cmsUrl.replace(/\/$/, '')}/wp-json/stad/v1/settings`).catch((e: { statusCode?: number }) => {
      if (e?.statusCode === 404) return null
      throw e
    })
    return siteSettings(raw)
  })

// ---------- search (/search-index.json, /search-body.json) ----------

/**
 * Every published post and page, for site-wide search. Items hidden from search engines in Yoast
 * are left out of search too.
 */
export const loadSearch = (cmsUrl: string) =>
  once(`search:${cmsUrl}`, async (): Promise<{ docs: SearchDoc[], bodies: SearchBodies }> => {
    const [posts, pages, lk] = await Promise.all([loadPosts(cmsUrl), rawPages(cmsUrl), buildLookups(cmsUrl)])
    const docs: SearchDoc[] = []
    const bodies: SearchBodies = {}
    for (const p of posts) {
      if (p.seo.noindex) continue
      const path = postPath(p.slug)
      const names = p.categories.map((c) => c.name)
      docs.push({ kind: 'post', path, title: p.title, excerpt: p.excerpt, meta: names.join(' '), date: p.date, terms: names })
      bodies[path] = toPlainText(p.contentHtml)
    }
    for (const raw of pages) {
      const p = pageDetail(raw, cmsUrl, lk)
      if (p.seo.noindex) continue
      const path = p.slug === SLUGS.home ? '/' : `/${p.slug}/`
      const text = toPlainText(`${p.tagline} ${p.contentHtml} ${p.links.map((l) => `${l.label} ${l.description}`).join(' ')}`)
      docs.push({ kind: 'page', path, title: p.slug === SLUGS.home ? 'Home' : p.title, excerpt: describe(text, 200), meta: '', terms: ['Page'] })
      bodies[path] = text
    }
    return { docs, bodies }
  })
