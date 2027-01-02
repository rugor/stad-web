import { describe, expect, it } from 'vitest'
import type { WpMedia } from '../../shared/types/wp'
import { addContentVideos } from '../../shared/utils/normalize'
import { galleryIds, photos } from '../../shared/cms/load'

const CMS = 'https://cms.stadaconatenants.ca'
const VIDEO: WpMedia = {
  id: 20, source_url: `${CMS}/wp-content/uploads/clip.mp4`, mime_type: 'video/mp4', alt_text: 'The rally',
  caption: { rendered: '<p>Rally, December 2026.</p>\n' }, media_details: { width: 1920, height: 1080, length: 12 }, poster: { id: 21 },
}
const COVER: WpMedia = {
  id: 21, source_url: `${CMS}/wp-content/uploads/clip-cover.jpg`, mime_type: 'image/jpeg', lqip: 'data:image/webp;base64,AA',
  media_details: { width: 1920, height: 1080, sizes: { large: { width: 1024, height: 576, source_url: `${CMS}/wp-content/uploads/clip-cover-1024x576.jpg` } } },
}
const PHOTO: WpMedia = { id: 22, source_url: `${CMS}/wp-content/uploads/p.jpg`, mime_type: 'image/jpeg', media_details: { width: 800, height: 600 } }
const lk = (list: WpMedia[]) => ({ media: new Map(list.map((m) => [m.id, m])), categories: new Map() })

describe('photos() with videos', () => {
  it('a video becomes its cover (with blur-up, the video\'s shape) plus the video', () => {
    const [v, p] = photos([20, 22], CMS, lk([VIDEO, COVER, PHOTO]), true)
    expect(v!.video).toEqual({ src: VIDEO.source_url, width: 1920, height: 1080, mime: 'video/mp4' })
    expect(v!.img.src).toBe(COVER.source_url)
    expect(v!.img.lqip).toBe(COVER.lqip)
    expect(v!.img.alt).toBe('The rally')
    expect(v!.captionHtml).toBe('Rally, December 2026.')
    expect(p!.video).toBeUndefined()
  })
  it('without a cover: a dark box of the video\'s shape', () => {
    const [v] = photos([20], CMS, lk([{ ...VIDEO, poster: null }]), true)
    expect(v!.img.src).toMatch(/^data:image\/svg\+xml/)
    expect([v!.img.width, v!.img.height]).toEqual([1920, 1080])
  })
  it('plays the smaller web copy once it exists (same shape); a .mov original becomes mp4', () => {
    const web = `${CMS}/wp-content/uploads/clip-web.mp4`
    const [v] = photos([20], CMS, lk([{ ...VIDEO, mime_type: 'video/quicktime', web_src: web }, COVER]), true)
    expect(v!.video).toEqual({ src: web, width: 1920, height: 1080, mime: 'video/mp4' })
  })
  it('videos are left out where only photos belong (Home slider)', () => {
    expect(photos([20, 22], CMS, lk([VIDEO, COVER, PHOTO]))).toHaveLength(1)
  })
})

describe('addContentVideos', () => {
  it('a Video block (original URL in the text) plays the web copy', () => {
    const web = `${CMS}/wp-content/uploads/clip-web.mp4`
    const out = addContentVideos(`<figure class="wp-block-video"><video controls src="${VIDEO.source_url}"></video></figure>`, lk([{ ...VIDEO, web_src: web }, COVER]).media, CMS)
    expect(out).toContain(`data-video-src="${web}"`)
  })
  it('turns a Video block into its cover with blur-up, keeping the caption', () => {
    const html = `<figure class="wp-block-video"><video controls src="${VIDEO.source_url}"></video><figcaption class="wp-element-caption">Rally</figcaption></figure>`
    const out = addContentVideos(html, lk([VIDEO, COVER]).media, CMS)
    expect(out).toContain(`<span class="video-wrap" data-video-src="${VIDEO.source_url}" data-video-type="video/mp4" data-video-w="1920" data-video-h="1080">`)
    expect(out).toContain('<span class="lqip-wrap" style="background-image:url(&quot;data:image/svg+xml')
    expect(out).toMatch(/<img class="lqip" src="[^"]+clip-cover\.jpg" srcset="[^"]+1024w[^"]*" sizes="[^"]+" width="1920" height="1080" alt="The rally" loading="lazy"/)
    expect(out).not.toContain('<video')
    expect(out).toContain('<figcaption class="wp-element-caption">Rally</figcaption>')
  })
  it('leaves videos that aren\'t in the Media Library alone', () => {
    const html = '<figure class="wp-block-video"><video src="https://example.com/x.mp4"></video></figure>'
    expect(addContentVideos(html, new Map(), CMS)).toBe(html)
  })
})

describe('galleryIds', () => {
  it('row order; in a row its photos, then its videos; each item once', () => {
    expect(galleryIds({ image_rows: [{ images: [1, 2] }, { images: false, videos: [{ video: 20 }, { video: '21' }, { video: null }] }, { images: [2, 3] }] })).toEqual([1, 2, 20, 21, 3])
  })
})
