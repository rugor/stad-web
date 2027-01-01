// Shapes of the WordPress REST responses we use (only the fields we request),
// and the normalized records the pages render.

export interface Rendered {
  rendered: string
}

/** `featured_image` REST field (stad-headless content-model.php). */
export interface WpFeaturedImage {
  id: number
  url: string
  width: number
  height: number
  alt: string
}

/** One Support page link (Secure Custom Fields repeater `support_links`). */
export interface WpSupportLink {
  label?: string
  url?: string
  description?: string
}

/** `fields` REST field: Secure Custom Fields values (stad-headless fields.php). */
export interface WpFields {
  // Home page
  tagline?: string
  hero_image?: number | false | null
  /** Any page: show the map of our buildings under the heading. */
  show_map?: boolean | 0 | 1 | '' | '0' | '1'
  /** Any page: rows of photos (SCF repeater of galleries), shown as one grid. */
  image_rows?: { label?: string, images?: number[] | false | '', videos?: { video?: number | string | false | null }[] | false | '' }[] | false | ''
  /** Home slider photos (SCF gallery, IDs in order). */
  hero_slides?: number[] | false | null | ''
  cta_label?: string
  cta_url?: string
  cta_new_tab?: boolean | 0 | 1 | '0' | '1'
  /** Home: "What we're asking Council" cards (on unless turned off). */
  council_show?: boolean | 0 | 1 | '' | '0' | '1' | null
  council_heading?: string
  council_asks?: { title?: string, text?: string }[] | false | null | ''
  // Support page
  support_links?: WpSupportLink[] | false | null
  [key: string]: unknown
}

interface WpItem {
  id: number
  slug: string
  date: string
  modified: string
  title: Rendered
  content?: Rendered
  excerpt?: Rendered
  featured_image?: WpFeaturedImage | null
  fields?: WpFields | unknown[]
  /** Yoast's head data (titles, social, JSON-LD), as the CMS sends it. */
  yoast_head_json?: YoastHead
  /** Posts: category IDs. */
  categories?: number[]
  /** Yoast "Allow search engines to show this in search results?" = No (mu-plugin field). */
  seo_noindex?: boolean
}

export interface YoastHead {
  title?: string
  description?: string
  og_title?: string
  og_description?: string
  og_url?: string
  og_type?: string
  og_image?: { url: string, width?: number, height?: number, type?: string }[]
  twitter_title?: string
  twitter_description?: string
  twitter_image?: string
  article_published_time?: string
  article_modified_time?: string
  schema?: { '@context'?: string, '@graph'?: Record<string, unknown>[] }
  [key: string]: unknown
}

export type WpPost = WpItem
export type WpPage = WpItem

export interface WpMediaSize {
  width: number
  height: number
  source_url: string
  mime_type?: string
}

export interface WpMedia {
  id: number
  source_url: string
  alt_text?: string
  mime_type?: string
  caption?: Rendered
  media_details?: {
    width?: number
    height?: number
    /** Videos: length in seconds. */
    length?: number
    sizes?: Record<string, WpMediaSize>
  }
  /** Blur-up placeholder (data: URI) from the CMS; null if none. */
  lqip?: string | null
  /** Videos: the cover image (video.php; the video's Featured image); null if none. */
  poster?: { id: number } | null
  /** Smaller web copy of a video (video.php), once made; null until then. */
  web_src?: string | null
}

// ---------- normalized ----------

export interface Img {
  src: string
  srcset: string
  width: number
  height: number
  alt: string
  /** Tiny blurred placeholder (data: URI), shown until the image loads. */
  lqip?: string
}

export interface Adjacent {
  slug: string
  title: string
}

export interface Seo {
  /** The page's own title (without " | Stadacona Tenants Collective"). */
  title: string
  description: string
  image?: string | null
  // From Yoast, when the CMS has it (see yoastSeo() in shared/utils/normalize.ts):
  /** The full <title> as Yoast builds it (SEO title + separator + site name). */
  headTitle?: string | null
  /** Social sharing overrides (Yoast's Social tab). */
  ogTitle?: string | null
  ogDescription?: string | null
  imageWidth?: number | null
  imageHeight?: number | null
  /** JSON-LD graph, its URLs pointing at the public page. */
  schema?: string | null
  noindex?: boolean
}

/** A WordPress category, as REST sends it. */
export interface WpCategory {
  id: number
  slug: string
  name: string
  count: number
}

/** A category filter on the Posts page (only categories with posts). */
export interface Category {
  slug: string
  name: string
}

/** A post in lists (Posts page, Home's latest posts). */
export interface PostSummary {
  id: number
  slug: string
  title: string
  date: string
  /** Its categories, in the filter order ("Uncategorized" left out). */
  categories: Category[]
  /** Plain text, from the excerpt or the start of the post. */
  excerpt: string
  image: Img | null
}

export interface PostDetail extends PostSummary {
  /** The featured image's caption from the Media Library (with its photo credit), HTML. */
  imageCaptionHtml: string
  contentHtml: string
  seo: Seo
  /** Links at the foot of a post (null at either end). */
  older: Adjacent | null
  newer: Adjacent | null
}

export interface SupportLink {
  label: string
  url: string
  description: string
  external: boolean
}

/** A short video clip uploaded to WordPress. */
export interface Video {
  src: string
  width: number
  height: number
  mime: string
}

/**
 * A photo (Home slider, image grid) and its Media Library caption (HTML, may be empty). For a
 * video (image grid only) `img` is its cover image, shown with a play icon until played.
 */
export interface HeroSlide {
  img: Img
  captionHtml: string
  video?: Video
}

export interface PageDetail {
  id: number
  slug: string
  title: string
  contentHtml: string
  /** Home: a short line under the name. */
  tagline: string
  /** Home: the large image. */
  hero: Img | null
  /** The map of our buildings under the heading (Page options → "Show the map"). */
  showMap: boolean
  /** The image grid (Image rows, all rows in order; empty: no grid). */
  gallery: HeroSlide[]
  /** Home: photos shown after the name and button, as a slider (empty: no slider). */
  slides: HeroSlide[]
  /** Home: the button under the name (a default when the fields are empty). */
  cta: { label: string, to: string, external: boolean, newTab: boolean }
  /** Support: the link cards. */
  links: SupportLink[]
  /** Home: "What we're asking Council", numbered cards above "Latest" (null: hidden or no cards). */
  asks: { heading: string, items: { title: string, text: string }[] } | null
  seo: Seo
}

/** stad/v1/settings: things shown on every page (Site settings in WordPress). */
export interface SiteSettings {
  /** The site menu, in order (Site settings → Menu; Home, Posts, Support when empty). */
  menu: MenuItem[]
  /** More pages, in the footer only (Site settings → Footer links; none when empty). */
  footer: MenuItem[]
  instagram: { label: string, url: string }
  /** The contact email, encoded (shared/utils/contact.ts); '' when none is set. Never plain text. */
  contact: string
  /** Null until a TikTok link is entered in Site settings. */
  tiktok: { label: string, url: string } | null
}

export interface MenuItem {
  label: string
  /** A site path ("/posts/"). */
  to: string
}
