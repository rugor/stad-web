// <head> tags for every page, rendered into the static HTML: title, description, canonical,
// robots, Open Graph, Twitter and JSON-LD. Posts and pages carry Yoast's data (see yoastSeo() in
// shared/utils/normalize.ts); the Posts list uses its own text.

import type { Seo } from '#shared/types/wp'
import { SITE_URL } from '#shared/utils/normalize'

export const SITE_NAME = 'Stadacona Tenants Collective'
const DEFAULT_DESCRIPTION = 'Stadacona Tenants Collective: tenants organizing together against eviction.'
/** Share image when a page has none of its own (no featured image, nothing in Yoast's Social tab). */
const DEFAULT_IMAGE = { url: `${SITE_URL}/og-default.jpg`, width: 1200, height: 630, alt: SITE_NAME }

interface Options {
  /** Path on the site, e.g. "/posts/our-letter/". The canonical always comes from it. */
  path: string
  type?: 'website' | 'article'
  published?: string
}

export function useSeo(seo: MaybeRefOrGetter<Seo | null | undefined>, options: MaybeRefOrGetter<Options>) {
  const s = computed(() => toValue(seo))
  const o = computed(() => toValue(options))
  const isHome = computed(() => o.value.path === '/')
  // Yoast's full title when there is one; otherwise "Page | Stadacona Tenants Collective". Home
  // is just the name.
  const yoastTitle = computed(() => (isHome.value ? null : s.value?.headTitle || null))
  const title = computed(() => yoastTitle.value || (isHome.value || !s.value?.title ? SITE_NAME : s.value.title))
  const fullTitle = computed(() => (yoastTitle.value || title.value === SITE_NAME ? title.value : `${title.value} | ${SITE_NAME}`))
  // A page with no text (e.g. Images) would otherwise be described by its own title.
  const description = computed(() => {
    const d = s.value?.description?.trim()
    return (d && d.toLowerCase() !== (s.value?.title ?? '').trim().toLowerCase() ? d : DEFAULT_DESCRIPTION).slice(0, 300)
  })
  // Yoast's social title is its title pattern unless an editor wrote one; Home is just the name.
  const ogTitle = computed(() => {
    const t = s.value?.ogTitle
    return t && !(isHome.value && t === s.value?.headTitle) ? t : fullTitle.value
  })
  const canonical = computed(() => `${SITE_URL}${o.value.path}`)

  useHead({
    titleTemplate: () => (yoastTitle.value || title.value === SITE_NAME ? '%s' : `%s | ${SITE_NAME}`),
    link: [{ rel: 'canonical', href: canonical }],
    script: computed(() => (s.value?.schema ? [{ type: 'application/ld+json', key: 'yoast-schema', innerHTML: s.value.schema }] : [])),
  })
  useSeoMeta({
    title,
    description,
    robots: () => (s.value?.noindex ? 'noindex, follow' : undefined),
    ogTitle,
    ogDescription: () => s.value?.ogDescription || description.value,
    ogUrl: canonical,
    ogType: () => o.value.type ?? 'website',
    ogSiteName: SITE_NAME,
    ogImage: () => s.value?.image || DEFAULT_IMAGE.url,
    ogImageWidth: () => (s.value?.image ? s.value.imageWidth || undefined : DEFAULT_IMAGE.width),
    ogImageHeight: () => (s.value?.image ? s.value.imageHeight || undefined : DEFAULT_IMAGE.height),
    ogImageAlt: () => (s.value?.image ? undefined : DEFAULT_IMAGE.alt),
    twitterCard: 'summary_large_image',
    articlePublishedTime: () => o.value.published,
  })
}
