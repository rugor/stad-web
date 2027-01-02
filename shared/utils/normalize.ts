// Pure helpers that turn raw CMS data into what the site renders.
// Run at build time; unit-tested in test/unit/normalize.test.ts.

import type { Img, Seo, Video, WpMedia, YoastHead } from '../types/wp'

/** The public site's address: canonical URLs, sitemap, JSON-LD. Change it here (only). */
export const SITE_URL = 'https://stadaconatenants.ca'

// Links to any of these are links into the site (or its media). The first is the site itself;
// the tryl.es pair is where it was developed, so older links in content still map.
const SITE_HOSTS = ['stadaconatenants.ca', 'www.stadaconatenants.ca', 'cms.stadaconatenants.ca', 'stad.tryl.es', 'stadcms.tryl.es']

/**
 * Point CMS links at the public site, leaving media URLs alone.
 * - https://cms.stadaconatenants.ca/posts/x/     → https://stadaconatenants.ca/posts/x/
 * - https://<cms>/wp-content/uploads/…           stays (media is served by the CMS)
 * - media on any other of our hosts              → the CMS
 * - http:// links and www. are upgraded/normalized
 */
export function mapHost(input: string, cmsUrl: string): string {
  const cmsHost = new URL(cmsUrl).host
  const hosts = [...new Set([cmsHost, ...SITE_HOSTS])].map((h) => h.replace(/\./g, '\\.'))
  const re = new RegExp(`https?://(${hosts.join('|')})(/[^\\s"'<>)]*)?`, 'g')
  return input.replace(re, (_match, host: string, path = '') => {
    if (path.startsWith('/wp-content/') || path.startsWith('/wp-admin') || path.startsWith('/wp-json')) {
      // Media lives on the CMS.
      const mediaHost = new URL(cmsUrl).host
      return `${mediaHost.endsWith('.local') ? 'http' : 'https'}://${mediaHost}${path}`
    }
    return `${SITE_URL}${path}`
  })
}

/** Deep-map every string inside a value (ACF objects). */
export function mapDeep<T>(value: T, cmsUrl: string): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return mapHost(v, cmsUrl)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  return walk(value) as T
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ',
  hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  middot: '·', bull: '•', times: '×', copy: '©', deg: '°',
}

/** Decode HTML entities in WP's `title.rendered` (e.g. `&#038;`, `&#8217;`) for plain-text use. */
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
}

/** Strip tags → plain text (for descriptions). */
export function toPlainText(html: string): string {
  return decodeEntities(html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

/** A meta description from body HTML: plain text, cut at a word boundary. */
export function describe(html: string, max = 160): string {
  const text = toPlainText(html)
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}…`
}

/** Build a responsive image from a WP media record. */
export function toImg(media: WpMedia | undefined, cmsUrl: string, alt?: string): Img | null {
  if (!media?.source_url) return null
  const sizes = media.media_details?.sizes ?? {}
  const width = media.media_details?.width ?? sizes.full?.width ?? 0
  const height = media.media_details?.height ?? sizes.full?.height ?? 0
  const candidates = [
    ...Object.entries(sizes).filter(([name, s]) => name !== 'full' && name !== 'thumbnail' && s.width >= 300).map(([, s]) => s),
    { width, height, source_url: media.source_url },
  ]
    .filter((s) => s.width > 0)
    .sort((a, b) => a.width - b.width)
  const unique = [...new Map(candidates.map((s) => [s.width, s])).values()]
  const lqip = placeholderOf(media)
  return {
    src: mapHost(media.source_url, cmsUrl),
    srcset: unique.map((s) => `${mapHost(s.source_url, cmsUrl)} ${s.width}w`).join(', '),
    width,
    height,
    alt: alt || media.alt_text || '',
    ...(lqip ? { lqip } : {}),
  }
}

// ---------- videos ----------

/**
 * A video's file, size and type; null for anything that isn't a video. Plays the smaller web copy
 * (video.php) once it exists; the size stays the original's (same shape).
 */
export function toVideo(media: WpMedia | undefined, cmsUrl: string): Video | null {
  if (!media?.source_url || !media.mime_type?.startsWith('video/')) return null
  return {
    src: mapHost(media.web_src || media.source_url, cmsUrl),
    width: media.media_details?.width ?? 0,
    height: media.media_details?.height ?? 0,
    mime: media.web_src ? 'video/mp4' : media.mime_type,
  }
}

/** A plain dark box of the video's shape: the cover while a video has none (shouldn't happen). */
function blankCover(width: number, height: number): string {
  const w = width || 16
  const h = height || 9
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#111"/></svg>`)}`
}

/**
 * A video's cover as an Img (its Featured image, made by video.php, with srcset and blur-up),
 * sized like the video so the tile and viewer frame have the video's proportions.
 */
export function videoCover(video: Video, media: WpMedia, cover: WpMedia | undefined, cmsUrl: string): Img {
  const img = toImg(cover, cmsUrl, media.alt_text)
  const width = video.width || img?.width || 0
  const height = video.height || img?.height || 0
  return img ? { ...img, width, height } : { src: blankCover(width, height), srcset: '', width, height, alt: media.alt_text ?? '' }
}

/** Attributes for the span.video-wrap around a video's cover; PostLightbox plays the video from them. */
export function videoData(video: Video): Record<string, string> {
  return { 'data-video-src': video.src, 'data-video-type': video.mime, 'data-video-w': String(video.width), 'data-video-h': String(video.height) }
}

const attrEsc = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * Video blocks in body text (`<figure class="wp-block-video"><video src=…>`) become the video's
 * cover with blur-up and a play icon, like an image; the viewer (PostLightbox) plays it. The
 * caption is kept. Videos not in the Media Library are left as they are.
 */
export function addContentVideos(html: string, media: Map<number, WpMedia>, cmsUrl: string): string {
  if (!/<video\b/i.test(html)) return html
  const byUrl = new Map<string, WpMedia>()
  for (const m of media.values()) if (m.mime_type?.startsWith('video/')) byUrl.set(mapHost(m.source_url, cmsUrl), m)
  return html.replace(/<video\b[^>]*>[\s\S]*?<\/video>/gi, (tag) => {
    const src = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1]
    const m = src ? byUrl.get(mapHost(src, cmsUrl)) : undefined
    const video = toVideo(m, cmsUrl)
    if (!m || !video) return tag
    const img = videoCover(video, m, m.poster ? media.get(m.poster.id) : undefined, cmsUrl)
    const attrs: Record<string, string> = {
      'class': img.lqip ? 'lqip' : '',
      src: img.src,
      ...(img.srcset ? { srcset: img.srcset, sizes: CONTENT_IMAGE_SIZES } : {}),
      width: String(img.width),
      height: String(img.height),
      alt: img.alt,
      loading: 'lazy',
      decoding: 'async',
    }
    const imgTag = `<img ${Object.entries(attrs).filter(([k, v]) => v || k === 'alt').map(([k, v]) => `${k}="${attrEsc(v)}"`).join(' ')}>`
    const blur = img.lqip ? ` style="background-image:${blurBackground(img.lqip, img.width, img.height).replace(/"/g, '&quot;')}"` : ''
    const data = Object.entries(videoData(video)).map(([k, v]) => ` ${k}="${attrEsc(v)}"`).join('')
    return `<span class="video-wrap"${data}><span class="${img.lqip ? 'lqip-wrap' : 'zoom-wrap'}"${blur}>${imgTag}</span></span>`
  })
}

// ---------- blur-up placeholders ----------

/**
 * The CMS's tiny placeholder for a media item, if it's worth showing. GIF is skipped (often
 * animated). PNGs get one too (photos are often uploaded as PNG screenshots): the blur is removed
 * once the photo has loaded (main.css), so it never shows through a transparent PNG.
 */
export function placeholderOf(media: WpMedia | undefined): string | null {
  if (!media?.lqip || !media.lqip.startsWith('data:image/')) return null
  return media.mime_type === 'image/gif' ? null : media.lqip
}

/**
 * A blurred placeholder as an SVG data URI, for use as a CSS `background-image` value. The blur
 * is drawn by the SVG, so it stays smooth at any size and doesn't bleed past the edges
 * (copied from russellgordon.com). Light blur (8 on a 320-wide canvas) over the 64 px placeholder
 * (lqip.php): soft focus, the photo still recognisable (was 20 with 32 px; as on germainekoh.com).
 */
export function blurBackground(lqip: string, width: number, height: number): string {
  const ratio = width > 0 && height > 0 ? height / width : 0.5625
  const w = 320
  const h = Math.max(1, Math.round(w * ratio))
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}'>`
    + `<filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='8'/>`
    + `<feColorMatrix values='1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 100 -1' result='s'/>`
    + `<feFlood x='0' y='0' width='100%' height='100%'/><feComposite operator='out' in='s'/>`
    + `<feComposite in2='SourceGraphic'/><feGaussianBlur stdDeviation='8'/></filter>`
    + `<image width='100%' height='100%' x='0' y='0' preserveAspectRatio='none' style='filter: url(#b);' href='${lqip}'/></svg>`
  return `url("data:image/svg+xml;charset=utf-8,${svg.replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, '%22')}")`
}

/**
 * Blur-up: the wrapper (class "lqip-wrap") shows the blurred placeholder as its background; the
 * photo inside (class "lqip") starts transparent and fades in once loaded (script in app.vue).
 * Undefined when the image has no placeholder.
 */
export function imgBlurStyle(img: Img | null | undefined): Record<string, string> | undefined {
  return img?.lqip ? { backgroundImage: blurBackground(img.lqip, img.width, img.height) } : undefined
}

/** Body images fill the text column (max 768 px wide): what the browser should pick from srcset. */
export const CONTENT_IMAGE_SIZES = '(min-width: 768px) 768px, 100vw'

/**
 * WordPress gives body images `sizes="auto, (max-width: 796px) 100vw, 796px"`, sized for the
 * image itself; on the site they fill the column, so the browser is told the column's width.
 */
export function contentImageSizes(html: string): string {
  return html.replace(/<img\b[^>]*\bwp-image-\d+[^>]*>/gi, (tag) =>
    /\ssizes=/i.test(tag) ? tag.replace(/\ssizes=(["'])[^"']*\1/i, ` sizes="${CONTENT_IMAGE_SIZES}"`) : tag)
}

/**
 * Wrap every WordPress image inside body HTML (class="wp-image-ID") with its blurred placeholder.
 * Images without a placeholder, or already wrapped, are left alone.
 */
export function addContentPlaceholders(html: string, media: Map<number, WpMedia>): string {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const id = Number(/\bwp-image-(\d+)\b/.exec(tag)?.[1])
    const m = id ? media.get(id) : undefined
    const lqip = placeholderOf(m)
    if (!lqip || /\sclass=(["'])(?:[^"']*\s)?lqip[\s"']/i.test(tag)) return tag
    const attr = (name: string) => Number(new RegExp(`\\s${name}=["']?(\\d+)`, 'i').exec(tag)?.[1]) || 0
    const width = attr('width') || m!.media_details?.width || 0
    const height = attr('height') || m!.media_details?.height || 0
    const blur = blurBackground(lqip, width, height).replace(/"/g, '&quot;')
    const img = tag.replace(/\sclass=(["'])/i, ' class=$1lqip ')
    return `<span class="lqip-wrap" style="background-image:${blur}">${img}</span>`
  })
}

// ---------- Yoast SEO ----------

/** Yoast's head JSON with every CMS page link pointed at the public site (media stays on the CMS). */
export function mapYoast(yoast: YoastHead | undefined, cmsUrl: string): YoastHead | undefined {
  if (!yoast) return yoast
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return mapHost(v, cmsUrl)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
    return v
  }
  return walk(yoast) as YoastHead
}

/**
 * Yoast's JSON-LD graph for a page, ready for a <script type="application/ld+json">:
 *   - its URL for the item (WordPress's, e.g. /<slug>/ for posts) becomes the public page's;
 *   - author archive links are dropped (the site has no author pages; they reveal user names);
 *   - the WebSite search action is dropped (the site has no search);
 *   - every person (post authors) is shown as the collective, whatever the WordPress users are
 *     called, and without Gravatar pictures (their address comes from the account's e-mail).
 */
export const PERSON = { name: 'Stadacona Tenants Collective', sameAs: [] as string[] }

export function yoastSchema(yoast: YoastHead, canonical: string): string | null {
  const graph = yoast.schema?.['@graph']
  if (!graph?.length) return null
  const clean = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(clean)
    if (!v || typeof v !== 'object') return v
    const o = v as Record<string, unknown>
    const out: Record<string, unknown> = {}
    for (const [k, x] of Object.entries(o)) {
      if (typeof x === 'string' && /\/author\//.test(x) && (k === 'url' || k === 'sameAs')) continue
      if (k === 'potentialAction' && o['@type'] === 'WebSite') continue
      if ((k === 'image' || k === 'logo') && JSON.stringify(x).includes('gravatar.com')) continue
      out[k] = clean(x)
    }
    if (typeof o['@id'] === 'string' && o['@id'].includes('#/schema/person/')) {
      out.name = PERSON.name
      // The full node (not just a reference like an Article's author).
      if (o['@type']) Object.assign(out, { url: `${SITE_URL}/`, ...(PERSON.sameAs.length ? { sameAs: PERSON.sameAs } : {}) })
    }
    return out
  }
  const schema = clean(yoast.schema) as { '@graph': Record<string, unknown>[] }
  // One author: authors point at the site's owner (the WebSite's publisher), and the
  // graph keeps a single node per @id.
  const owner = (schema['@graph'].find((n) => n['@type'] === 'WebSite')?.publisher as { '@id'?: string } | undefined)?.['@id']
  let json = JSON.stringify(schema)
  if (owner) json = json.replace(/"[^"]*#\/schema\/person\/[^"]*"/g, JSON.stringify(owner))
  const seen = new Set<unknown>()
  const parsed = JSON.parse(json) as { '@graph': Record<string, unknown>[] }
  parsed['@graph'] = parsed['@graph'].filter((n) => !n['@id'] || (seen.has(n['@id']) ? false : (seen.add(n['@id']), true)))
  json = JSON.stringify(parsed)
  const wpUrl = yoast.og_url
  if (wpUrl && wpUrl !== canonical) json = json.split(JSON.stringify(wpUrl).slice(1, -1)).join(canonical)
  // Safe inside <script>: no "</script>" can close it early.
  return json.replace(/</g, '\\u003c')
}

/**
 * A page's SEO with Yoast's data on top, where it is better than the site's own:
 *   - <title>: Yoast's (its SEO title, or the "title | site" pattern from Yoast's settings);
 *   - description: only one an editor wrote (Yoast's automatic one is a raw text snippet);
 *   - social title/description/image (Yoast's Social tab), the image with its size;
 *   - the JSON-LD graph (yoastSchema).
 * Yoast's robots are ignored (the CMS discourages search engines, so they say noindex for every
 * item); `noindex` is the item's own Yoast setting, from the mu-plugin's `seo_noindex`.
 */
export function yoastSeo(base: Seo, yoast: YoastHead | undefined, noindex: boolean | undefined, path: string, cmsUrl: string): Seo {
  const y = mapYoast(yoast, cmsUrl)
  if (!y) return { ...base, noindex: !!noindex }
  const text = (s: string | undefined) => (s ? decodeEntities(s).replace(/\s+/g, ' ').trim() : '')
  const written = text(y.description)
  const img = y.og_image?.[0]
  return {
    ...base,
    headTitle: text(y.title) || null,
    description: written || base.description,
    ogTitle: text(y.og_title) || null,
    // Without a written description, Yoast's og_description is its automatic snippet.
    ogDescription: (written && text(y.og_description)) || null,
    image: img?.url || base.image || null,
    imageWidth: img?.url ? img.width ?? null : null,
    imageHeight: img?.url ? img.height ?? null : null,
    schema: yoastSchema(y, `${SITE_URL}${path}`),
    noindex: !!noindex,
  }
}
