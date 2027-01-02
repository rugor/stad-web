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
      <!-- Documents / Links: an icon on each link (see .link-icons below). -->
      <div v-if="page.contentHtml.trim()" :class="page.slug === 'documents' && 'link-icons'">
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

<style scoped>
/* Documents / Links: a file (an upload: PDF, Word …) gets a document icon before it; a link to
   another site a link icon before it and the up-right arrow after it (as on Support). Lucide icons
   (FileText, Link, ArrowUpRight) in the link's colour, so editors only paste links. */
.link-icons :deep(a[href*="/wp-content/uploads/"]),
.link-icons :deep(a[href^="http"]:not([href*="stadaconatenants.ca"])) {
  position: relative;
  display: inline-block;
  padding-left: 1.75em;
}
.link-icons :deep(a[href*="/wp-content/uploads/"])::before,
.link-icons :deep(a[href^="http"]:not([href*="stadaconatenants.ca"]))::before {
  content: "";
  position: absolute;
  left: 0;
  top: 0.15em;
  width: 1.25em;
  height: 1.25em;
  background: currentColor;
  mask: var(--icon-file) no-repeat center / contain;
}
.link-icons :deep(a[href^="http"]:not([href*="stadaconatenants.ca"]))::before {
  mask-image: var(--icon-link);
}
.link-icons :deep(a[href^="http"]:not([href*="stadaconatenants.ca"]))::after {
  content: "";
  display: inline-block;
  width: 1.1em;
  height: 1.1em;
  margin-left: 0.25em;
  vertical-align: -0.2em;
  background: currentColor;
  mask: var(--icon-out) no-repeat center / contain;
}
/* A paragraph without a link under a link is its description: indented to the link's text, close
   under it. */
.link-icons :deep(p:has(a) + p:not(:has(a))) {
  margin-top: -0.75em;
  padding-left: 1.75em;
  color: var(--muted-foreground);
}
.link-icons {
  --icon-file: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z'/%3E%3Cpath d='M14 2v4a2 2 0 0 0 2 2h4'/%3E%3Cpath d='M10 9H8'/%3E%3Cpath d='M16 13H8'/%3E%3Cpath d='M16 17H8'/%3E%3C/svg%3E");
  --icon-link: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'/%3E%3Cpath d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'/%3E%3C/svg%3E");
  --icon-out: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 7h10v10'/%3E%3Cpath d='M7 17 17 7'/%3E%3C/svg%3E");
}
</style>
