import tailwindcss from '@tailwindcss/vite'
import { discoverSite } from './build/routes'

// Where content comes from at build time: the headless WordPress at stadcms.tryl.es.
// Override with NUXT_PUBLIC_CMS_URL (e.g. a local copy).
const cmsUrl = (process.env.NUXT_PUBLIC_CMS_URL || 'https://stadcms.tryl.es').replace(/\/$/, '')
const siteUrl = 'https://stad.tryl.es'
const SITE_NAME = 'Stadacona Tenants Collective'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  ssr: true,
  devtools: { enabled: true },

  modules: ['@nuxt/eslint', '@vueuse/nuxt', '@nuxtjs/robots', '@nuxtjs/sitemap', 'shadcn-nuxt'],

  // shadcn-vue components live in app/components/ui (added with `npx shadcn-vue add …`).
  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  runtimeConfig: {
    public: {
      cmsUrl,
      siteUrl,
    },
  },

  site: {
    url: siteUrl,
    name: SITE_NAME,
    trailingSlash: true,
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      titleTemplate: `%s | ${SITE_NAME}`,
      title: SITE_NAME,
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400..700&family=Nunito:wght@800&display=swap' },
      ],
      meta: [{ name: 'theme-color', content: '#bd3710' }],
    },
  },

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  robots: {
    // Dev hosting/previews must never be indexed; production allows all.
    disallow: process.env.NUXT_PUBLIC_NOINDEX === 'true' ? ['/'] : ['/preview/'],
  },

  sitemap: {
    exclude: ['/preview/**'],
  },

  nitro: {
    prerender: {
      // Routes are explicit (from the CMS). Crawling is off so a broken link inside
      // editor-written body text can't fail the whole build.
      crawlLinks: false,
      failOnError: true,
      // 404.html and 200.html are emitted by `nuxt generate` itself.
      routes: ['/sitemap.xml', '/robots.txt', '/preview/'],
    },
  },

  hooks: {
    async 'nitro:config'(nitroConfig) {
      // Only for `nuxt generate` (static); skip dev, prepare, typecheck.
      if (nitroConfig.dev || !nitroConfig.static) return
      const { routes, noindex } = await discoverSite(cmsUrl)
      nitroConfig.prerender ??= {}
      nitroConfig.prerender.routes = [...(nitroConfig.prerender.routes ?? []), ...routes]
      // Items hidden from search engines in Yoast: left out of the sitemap (the page itself gets
      // its robots meta from useSeo).
      nitroConfig.routeRules ??= {}
      for (const path of noindex) nitroConfig.routeRules[path] = { ...nitroConfig.routeRules[path], robots: false }
      console.info(`[routes] prerendering ${routes.length} content routes from ${cmsUrl}${noindex.length ? `; ${noindex.length} hidden from search engines` : ''}`)
    },
  },

  typescript: {
    strict: true,
  },
})
