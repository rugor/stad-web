// <head> tags for every page, rendered into the static HTML: title, description, canonical,
// robots, Open Graph, Twitter and JSON-LD. Posts and pages carry Yoast's data (see yoastSeo() in
// shared/utils/normalize.ts); the Posts list uses its own text.

import type { Seo } from '#shared/types/wp'
import { SITE_URL } from '#shared/utils/normalize'

export const SITE_NAME = 'Stadacona Tenants Collective'
const DEFAULT_DESCRIPTION = 'Stadacona Tenants Collective: tenants organizing together against eviction.'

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
  const description = computed(() => (s.value?.description || DEFAULT_DESCRIPTION).slice(0, 300))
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
    ogTitle: () => s.value?.ogTitle || fullTitle.value,
    ogDescription: () => s.value?.ogDescription || description.value,
    ogUrl: canonical,
    ogType: () => o.value.type ?? 'website',
    ogSiteName: SITE_NAME,
    ogImage: () => s.value?.image || undefined,
    ogImageWidth: () => s.value?.imageWidth || undefined,
    ogImageHeight: () => s.value?.imageHeight || undefined,
    twitterCard: 'summary_large_image',
    articlePublishedTime: () => o.value.published,
  })
}
