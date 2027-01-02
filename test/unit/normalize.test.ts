import { describe, expect, it } from 'vitest'
import { addContentPlaceholders, decodeEntities, describe as describeText, mapHost, mapYoast, placeholderOf, toImg, yoastSchema, yoastSeo } from '../../shared/utils/normalize'
import { siteLink } from '../../shared/cms/load'

const CMS = 'https://cms.stadaconatenants.ca'

describe('mapHost', () => {
  it('points page links at the public site and keeps media on the CMS', () => {
    expect(mapHost('<a href="https://cms.stadaconatenants.ca/posts/x/">', CMS)).toBe('<a href="https://stadaconatenants.ca/posts/x/">')
    expect(mapHost('https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg', CMS)).toBe('https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg')
    expect(mapHost('https://stadaconatenants.ca/wp-content/uploads/a.jpg', CMS)).toBe('https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg')
  })
})

describe('siteLink', () => {
  it('turns links to the site (or the CMS) into paths with a trailing slash', () => {
    expect(siteLink('https://stadaconatenants.ca/support', CMS)).toEqual({ to: '/support/', external: false })
    expect(siteLink('https://cms.stadaconatenants.ca/posts/a/#x', CMS)).toEqual({ to: '/posts/a/#x', external: false })
    expect(siteLink('/posts/', CMS)).toEqual({ to: '/posts/', external: false })
  })
  it('keeps other sites as full URLs', () => {
    expect(siteLink('https://www.gofundme.com/f/x', CMS)).toEqual({ to: 'https://www.gofundme.com/f/x', external: true })
  })
})

describe('text helpers', () => {
  it('decodes entities in titles', () => {
    expect(decodeEntities('Tenants &#038; Allies &#8217;26')).toBe('Tenants & Allies ’26')
  })
  it('makes a description cut at a word boundary', () => {
    const d = describeText(`<p>${'word '.repeat(60)}</p>`)
    expect(d.length).toBeLessThanOrEqual(160)
    expect(d.endsWith('word…')).toBe(true)
  })
})

describe('toImg / placeholderOf', () => {
  const media = {
    id: 5,
    source_url: 'https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg',
    mime_type: 'image/jpeg',
    alt_text: '',
    lqip: 'data:image/webp;base64,AAAA',
    media_details: { width: 2000, height: 1000, sizes: { medium_large: { width: 768, height: 384, source_url: 'https://cms.stadaconatenants.ca/wp-content/uploads/a-768x384.jpg' } } },
  }
  it('builds src, srcset, size, alt fallback and placeholder', () => {
    expect(toImg(media, CMS, 'Title')).toEqual({
      src: media.source_url,
      srcset: 'https://cms.stadaconatenants.ca/wp-content/uploads/a-768x384.jpg 768w, https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg 2000w',
      width: 2000,
      height: 1000,
      alt: 'Title',
      lqip: 'data:image/webp;base64,AAAA',
    })
  })
  it('gives PNGs a placeholder too, but not GIFs', () => {
    expect(placeholderOf({ ...media, mime_type: 'image/png' })).toBe('data:image/webp;base64,AAAA')
    expect(placeholderOf({ ...media, mime_type: 'image/gif' })).toBeNull()
  })
})

describe('addContentPlaceholders', () => {
  it('wraps WordPress images that have a placeholder', () => {
    const media = new Map([[7, { id: 7, source_url: 'x', mime_type: 'image/jpeg', lqip: 'data:image/webp;base64,AA' }]])
    const out = addContentPlaceholders('<img class="aligncenter wp-image-7" width="800" height="600" src="a.jpg"><img class="wp-image-8" src="b.jpg">', media)
    expect(out).toMatch(/^<span class="lqip-wrap" style="background-image:url\(&quot;data:image\/svg\+xml/)
    expect(out).toContain('<img class="lqip aligncenter wp-image-7"')
    expect(out.endsWith('<img class="wp-image-8" src="b.jpg">')).toBe(true)
  })
})

describe('yoastSeo', () => {
  const base = { title: 'Our letter', description: 'From the text.', image: null }
  const yoast = {
    title: 'Our letter | Stadacona Tenants Collective',
    og_description: 'Automatic snippet',
    og_url: 'https://cms.stadaconatenants.ca/posts/our-letter/',
    schema: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebPage', '@id': 'https://cms.stadaconatenants.ca/posts/our-letter/', 'url': 'https://cms.stadaconatenants.ca/posts/our-letter/', 'name': 'a </script> b' },
      { '@type': 'WebSite', 'url': 'https://cms.stadaconatenants.ca/', 'potentialAction': [{ '@type': 'SearchAction' }] },
      { '@type': 'Article', 'author': { 'name': 'stad_cms', '@id': 'https://cms.stadaconatenants.ca/#/schema/person/abc' } },
      { '@type': 'Person', '@id': 'https://cms.stadaconatenants.ca/#/schema/person/abc', 'name': 'stad_cms', 'url': 'https://cms.stadaconatenants.ca/author/stad_cms/', 'image': { url: 'https://secure.gravatar.com/avatar/x' } },
    ] },
  }
  it('takes the Yoast title; keeps the site description without a written one', () => {
    const s = yoastSeo(base, yoast, false, '/posts/our-letter/', CMS)
    expect(s.headTitle).toBe('Our letter | Stadacona Tenants Collective')
    expect([s.description, s.ogDescription, s.noindex]).toEqual(['From the text.', null, false])
  })
  it('falls back to the site\'s own SEO without Yoast', () => {
    expect(yoastSeo(base, undefined, undefined, '/x/', CMS)).toEqual({ ...base, noindex: false })
  })
  it('points JSON-LD at the public page, names authors as the collective, drops user details', () => {
    const json = yoastSchema(mapYoast(yoast, CMS)!, 'https://stadaconatenants.ca/posts/our-letter/')!
    expect(json).toContain('"url":"https://stadaconatenants.ca/posts/our-letter/"')
    expect(json).not.toMatch(/\/author\/|SearchAction|<\/script>|stad_cms|gravatar/)
    expect(JSON.parse(json)['@graph'][3].name).toBe('Stadacona Tenants Collective')
  })
})

describe('siteSettings', () => {
  it('uses the CMS values, or the defaults when missing or not a web address', async () => {
    const { siteSettings, DEFAULT_SETTINGS } = await import('../../shared/cms/load')
    expect(siteSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(siteSettings({ instagram: { label: ' @x ', url: 'https://instagram.com/x' } })).toEqual({ menu: DEFAULT_SETTINGS.menu, footer: [], contact: '', instagram: { label: '@x', url: 'https://instagram.com/x' }, tiktok: null })
    // TikTok: shown only with a web address; the handle comes from the link when no text is entered.
    expect(siteSettings({ tiktok: { label: '', url: 'https://www.tiktok.com/@stad?lang=en' } }).tiktok).toEqual({ label: '@stad', url: 'https://www.tiktok.com/@stad?lang=en' })
    expect(siteSettings({ tiktok: { label: 'x', url: 'javascript:alert(1)' } }).tiktok).toBeNull()
    // The menu: in the CMS's order, site paths only; nothing usable → Home, Posts, Support.
    const menu = (m: unknown) => siteSettings({ menu: m } as never).menu
    expect(menu([{ label: 'About', path: '/about/' }, { label: 'Home', path: '/' }, { label: 'Bad', path: 'https://x.com/' }, { label: '', path: '/posts/' }]))
      .toEqual([{ label: 'About', to: '/about/' }, { label: 'Home', to: '/' }])
    expect(menu([])).toEqual(DEFAULT_SETTINGS.menu)
    expect(menu('nope')).toEqual(DEFAULT_SETTINGS.menu)
    // Footer links: the same rules, but empty means none.
    expect(siteSettings({ footer: [{ label: 'About', path: '/about/' }, { label: 'X', path: 'https://x.com/' }] } as never).footer).toEqual([{ label: 'About', to: '/about/' }])
    expect(siteSettings(null).footer).toEqual([])
    expect(siteSettings({ instagram: { label: '', url: 'javascript:alert(1)' } })).toEqual(DEFAULT_SETTINGS)
  })
})

describe('postDetail', () => {
  it('keeps the featured image caption (photo credit) and its alt text', async () => {
    const { postDetail } = await import('../../shared/cms/load')
    const media = { id: 18, source_url: 'https://cms.stadaconatenants.ca/wp-content/uploads/a.jpg', alt_text: 'Holly Lodge', mime_type: 'image/jpeg', caption: { rendered: '<p>Tenants of Holly Lodge. Photo: Ben Nelms/CBC</p>\n' }, media_details: { width: 1024, height: 576 } }
    const post = { id: 17, slug: 'x', date: '2026-12-23T10:00:00', modified: '', title: { rendered: 'X' }, content: { rendered: '<p>Body text here.</p>' }, featured_image: { id: 18, url: '', width: 0, height: 0, alt: '' } }
    const d = postDetail(post, CMS, { media: new Map([[18, media]]), categories: new Map() })
    expect(d.imageCaptionHtml).toBe('Tenants of Holly Lodge. Photo: Ben Nelms/CBC')
    expect(d.image?.alt).toBe('Holly Lodge')
  })
})

describe('postDetail featured image fallback', () => {
  it('uses the post\'s featured_image field when the media item is hidden from REST', async () => {
    const { postDetail } = await import('../../shared/cms/load')
    const post = { id: 16, slug: 'x', date: '2026-12-23T10:00:00', modified: '', title: { rendered: 'X' }, content: { rendered: '<p>Body text here.</p>' }, featured_image: { id: 18, url: 'https://cms.stadaconatenants.ca/wp-content/uploads/h.jpg', width: 1024, height: 576, alt: 'Holly Lodge' } }
    const d = postDetail(post, CMS, { media: new Map(), categories: new Map() })
    expect(d.image).toEqual({ src: 'https://cms.stadaconatenants.ca/wp-content/uploads/h.jpg', srcset: '', width: 1024, height: 576, alt: 'Holly Lodge' })
  })
})

describe('contentImageSizes', () => {
  it('tells the browser body images fill the column', async () => {
    const { contentImageSizes, CONTENT_IMAGE_SIZES } = await import('../../shared/utils/normalize')
    const out = contentImageSizes('<img class="wp-image-31" srcset="a.jpg 796w" sizes="auto, (max-width: 796px) 100vw, 796px"><img src="x.jpg" sizes="50vw">')
    expect(out).toBe(`<img class="wp-image-31" srcset="a.jpg 796w" sizes="${CONTENT_IMAGE_SIZES}"><img src="x.jpg" sizes="50vw">`)
  })
})
