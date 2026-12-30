<script setup lang="ts">
// Dev only (npm run dev): the image grid filled with every photo in the WordPress Media Library,
// to try the grid and the viewer before a page has Image rows. Not built into the site:
// `nuxt generate` only prerenders routes from the CMS, and this page refuses to run outside dev.
import type { HeroSlide, WpMedia } from '#shared/types/wp'
import { MEDIA_FIELDS } from '#shared/cms/load'
import { toImg } from '#shared/utils/normalize'

if (!import.meta.dev) throw createError({ statusCode: 404, statusMessage: 'Page not found', fatal: true })
useSeoMeta({ title: 'Image grid (dev)', robots: 'noindex, nofollow' })

const cmsUrl = useRuntimeConfig().public.cmsUrl as string
const { data: images } = await useAsyncData('dev:image-grid', async (): Promise<HeroSlide[]> => {
  const list = await $fetch<WpMedia[]>(`${cmsUrl}/wp-json/wp/v2/media`, { query: { per_page: 100, media_type: 'image', _fields: MEDIA_FIELDS } })
  // Each photo three times, so there are enough to see the masonry layout.
  return [0, 1, 2].flatMap((n) => list.flatMap((m) => {
    const img = toImg(m, cmsUrl)
    return img ? [{ img: { ...img, src: `${img.src}#${n}` }, captionHtml: (m.caption?.rendered ?? '').replace(/^<p>|<\/p>\s*$/g, '') }] : []
  }))
}, { default: () => [] })
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">Images (dev)</h1>
      </div>
    </section>
    <p class="mx-auto max-w-6xl px-4 pt-10 text-muted-foreground md:px-8 md:pt-16">Dev only: every Media Library photo, three times. Not part of the site.</p>
    <!-- As on a real page (PageView): the header's grid. -->
    <div class="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-16">
      <ImageGrid v-if="images.length" :images="images" />
    </div>
  </div>
</template>
