import tailwindcss from '@tailwindcss/vite'
import { discoverSite } from './build/routes'
import { SITE_URL as siteUrl } from './shared/utils/normalize'

// Where content comes from at build time: the headless WordPress at cms.stadaconatenants.ca.
// Override with NUXT_PUBLIC_CMS_URL (e.g. a local copy).
const cmsUrl = (process.env.NUXT_PUBLIC_CMS_URL || 'https://cms.stadaconatenants.ca').replace(/\/$/, '')
const SITE_NAME = 'Stadacona Tenants Collective'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  ssr: true,
  devtools: { enabled: true },

  modules: ['@nuxt/eslint', '@vueuse/nuxt', '@nuxtjs/robots', '@nuxtjs/sitemap', 'shadcn-nuxt', 'nuxt-gtag'],

  // shadcn-vue components live in app/components/ui (added with `npx shadcn-vue add …`).
  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  // Google Analytics 4: only in deploy builds (deploy.yml / deploy-local.sh set the ID), so local
  // dev, CI and e2e never send hits. Page changes are counted by GA's "browser history events".
  gtag: {
    enabled: !!process.env.NUXT_PUBLIC_GTAG_ID,
    id: process.env.NUXT_PUBLIC_GTAG_ID,
    // Anonymous statistics only (the Privacy page says so): no Google signals, no ad personalisation.
    config: { allow_google_signals: false, allow_ad_personalization_signals: false },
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
        // Favicons: the window from the logo on its orange (public/). favicon.ico (16/32/48) for
        // browsers and search results, Apple touch icon for iPhone/iPad home screens, the manifest's
        // icons for Android (including a maskable one with room to crop).
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        // use-credentials: browsers fetch the manifest without the staging password otherwise (401).
        { rel: 'manifest', href: '/site.webmanifest', crossorigin: 'use-credentials' },
        { rel: 'preload', href: '/fonts/GT-Maru-Medium.woff2', as: 'font', type: 'font/woff2', crossorigin: '' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400..700&display=swap' },
      ],
      meta: [{ name: 'theme-color', content: '#bd3710' }],
    },
  },

  // Flickity's own styles (the Home slider, HomeHero.vue) before the site's.
  css: ['flickity/css/flickity.css', '~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  robots: {
    // Dev hosting/previews must never be indexed; production allows all.
    disallow: process.env.NUXT_PUBLIC_NOINDEX === 'true' ? ['/'] : ['/preview/'],
  },

  sitemap: {
    exclude: ['/preview/**', '/unsubscribe/**', '/dev/**'],
  },

  nitro: {
    prerender: {
      // Routes are explicit (from the CMS). Crawling is off so a broken link inside
      // editor-written body text can't fail the whole build.
      crawlLinks: false,
      failOnError: true,
      // 404.html and 200.html are emitted by `nuxt generate` itself.
      routes: ['/sitemap.xml', '/robots.txt', '/search-index.json', '/search-body.json', '/preview/', '/unsubscribe/'],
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
