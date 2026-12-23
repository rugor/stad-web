import { afterEach, describe, expect, it, vi } from 'vitest'
import { discoverRoutes, discoverSite, STATIC_ROUTES } from '../../build/routes'

const page = (items: { id: number, slug: string, seo_noindex?: boolean }[], totalPages = 1) =>
  new Response(JSON.stringify(items), { headers: { 'x-wp-totalpages': String(totalPages) } })

afterEach(() => vi.unstubAllGlobals())

describe('discoverRoutes', () => {
  it('builds trailing-slash routes for posts and extra pages, following pagination', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input)
      const n = url.searchParams.get('page')
      if (url.pathname.endsWith('/posts')) return n === '2' ? page([{ id: 2, slug: 'b' }], 2) : page([{ id: 1, slug: 'a' }], 2)
      // Home and Support have their own routes.
      if (url.pathname.endsWith('/pages')) return page([{ id: 3, slug: 'home' }, { id: 4, slug: 'support' }, { id: 5, slug: 'about' }])
      throw new Error(`unexpected ${input}`)
    }))
    expect(await discoverRoutes('https://cms.example')).toEqual([...STATIC_ROUTES, '/posts/a/', '/posts/b/', '/about/'])
  })

  it('lists items hidden from search engines in Yoast, never Home', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      if (new URL(input).pathname.endsWith('/posts')) return page([{ id: 1, slug: 'a', seo_noindex: true }])
      return page([{ id: 3, slug: 'home', seo_noindex: true }, { id: 5, slug: 'about', seo_noindex: true }])
    }))
    expect((await discoverSite('https://cms.example')).noindex).toEqual(['/posts/a/', '/about/'])
  })

  it('fails loudly when the CMS errors, so a broken build never deploys', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    await expect(discoverRoutes('https://cms.example')).rejects.toThrow(/HTTP 500/)
  })
})
