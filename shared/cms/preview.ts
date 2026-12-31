// Drafts for /preview/: runs in the editor's browser. Fetches the signed draft from the CMS
// (stad-headless preview.php) and only the media this one draft needs, then builds the same
// page data as the build does (shared/cms/load.ts).

import type { PageDetail, PostDetail, WpCategory, WpMedia, WpPage } from '../types/wp'
import { decodeEntities } from '../utils/normalize'
import { fieldsOf, galleryIds, MEDIA_FIELDS, pageDetail, postDetail, type Lookups } from './load'

export const PREVIEW_TYPES = ['post', 'page'] as const
export type PreviewType = typeof PREVIEW_TYPES[number]

export interface PreviewQuery {
  type: string
  id: string
  exp: string
  sig: string
}

export type Preview =
  | { type: 'post', post: PostDetail }
  | { type: 'page', page: PageDetail }

const base = (cmsUrl: string) => cmsUrl.replace(/\/$/, '')

/** Media IDs used by an item: featured image, the Home image and slides fields, images in its body text. */
function mediaIds(item: WpPage): number[] {
  const ids = [...(item.content?.rendered ?? '').matchAll(/\bwp-image-(\d+)\b/g)].map((m) => Number(m[1]))
  const f = fieldsOf(item)
  const hero = Number(f.hero_image) || 0
  const slides = Array.isArray(f.hero_slides) ? f.hero_slides.map(Number) : []
  return [...new Set([item.featured_image?.id ?? 0, hero, ...slides, ...galleryIds(f), ...ids].filter(Boolean))]
}

// The CMS sends REST responses with a 2-day browser cache; previews must show the latest captions.
async function lookupsFor(cmsUrl: string, item: WpPage): Promise<Lookups> {
  const ids = mediaIds(item)
  const [list, cats] = await Promise.all([
    ids.length
      ? $fetch<WpMedia[]>(`${base(cmsUrl)}/wp-json/wp/v2/media`, { query: { include: ids.join(','), per_page: 100, _fields: MEDIA_FIELDS }, cache: 'no-store' })
      : Promise.resolve([] as WpMedia[]),
    item.categories?.length
      ? $fetch<WpCategory[]>(`${base(cmsUrl)}/wp-json/wp/v2/categories`, { query: { include: item.categories.join(','), _fields: 'id,slug,name,count' }, cache: 'no-store' }).catch(() => [] as WpCategory[])
      : Promise.resolve([] as WpCategory[]),
  ])
  return {
    media: new Map(list.map((m) => [m.id, m])),
    categories: new Map(cats.filter((c) => c.slug !== 'uncategorized').map((c) => [c.id, { slug: c.slug, name: decodeEntities(c.name) }])),
  }
}

export async function loadPreview(cmsUrl: string, q: PreviewQuery): Promise<Preview> {
  const type = q.type as PreviewType
  if (!PREVIEW_TYPES.includes(type)) throw createError({ statusCode: 400, statusMessage: 'Unknown preview type' })
  const item = await $fetch<WpPage>(`${base(cmsUrl)}/wp-json/stad/v1/preview`, { query: { ...q } })
  const lk = await lookupsFor(cmsUrl, item)
  return type === 'post' ? { type, post: postDetail(item, cmsUrl, lk) } : { type, page: pageDetail(item, cmsUrl, lk) }
}
