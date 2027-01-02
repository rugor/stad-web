<script setup lang="ts">
// Any WordPress page without its own layout (pages/[slug].vue and /preview/), laid out like
// Support: the heading on the orange band, then the map of our buildings when the page's
// "Show the map" is on, then the text, then its image grid (Image rows) if it has one.
import type { PageDetail } from '#shared/types/wp'

defineProps<{ page: PageDetail }>()
</script>

<template>
  <article :id="`post-${page.id}`">
    <section class="bg-orange text-ink">
      <!-- The header's grid: the title lines up with the logo. -->
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">{{ page.title }}</h1>
      </div>
    </section>
    <!-- On the header's grid: the map, the text and the photo grids all from the logo's left edge
         to the search button's right edge. -->
    <div class="mx-auto max-w-6xl space-y-12 px-4 py-10 md:px-8 md:py-16">
      <BuildingsMap v-if="page.showMap" />
      <div v-if="page.contentHtml.trim()">
        <ContentHtml :html="page.contentHtml" />
      </div>
    </div>
    <!-- The page's image grid (Image rows), on the header's grid: from the logo's left edge to the
         search button's right edge. -->
    <div v-if="page.gallery.length" class="mx-auto max-w-6xl px-4 pb-12 md:px-8 md:pb-16">
      <LazyImageGrid :images="page.gallery" />
    </div>
  </article>
</template>
