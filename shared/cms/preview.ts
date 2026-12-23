// Drafts for /preview/: runs in the editor's browser. Fetches the signed draft from the CMS
// (stad-headless preview.php) and only the media this one draft needs, then builds the same
// page data as the build does (shared/cms/load.ts).

import type { PageDetail, PostDetail, WpMedia, WpPage } from '../types/wp'
import { fieldsOf, MEDIA_FIELDS, pageDetail, postDetail, type Lookups } from './load'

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

/** Media IDs used by an item: featured image, the Home image field, images in its body text. */
function mediaIds(item: WpPage): number[] {
  const ids = [...(item.content?.rendered ?? '').matchAll(/\bwp-image-(\d+)\b/g)].map((m) => Number(m[1]))
  const hero = Number(fieldsOf(item).hero_image) || 0
  return [...new Set([item.featured_image?.id ?? 0, hero, ...ids].filter(Boolean))]
}

async function lookupsFor(cmsUrl: string, item: WpPage): Promise<Lookups> {
  const ids = mediaIds(item)
  const list = ids.length
    ? await $fetch<WpMedia[]>(`${base(cmsUrl)}/wp-json/wp/v2/media`, { query: { include: ids.join(','), per_page: 100, _fields: MEDIA_FIELDS } })
    : []
  return { media: new Map(list.map((m) => [m.id, m])) }
}

export async function loadPreview(cmsUrl: string, q: PreviewQuery): Promise<Preview> {
  const type = q.type as PreviewType
  if (!PREVIEW_TYPES.includes(type)) throw createError({ statusCode: 400, statusMessage: 'Unknown preview type' })
  const item = await $fetch<WpPage>(`${base(cmsUrl)}/wp-json/stad/v1/preview`, { query: { ...q } })
  const lk = await lookupsFor(cmsUrl, item)
  return type === 'post' ? { type, post: postDetail(item, cmsUrl, lk) } : { type, page: pageDetail(item, cmsUrl, lk) }
}
