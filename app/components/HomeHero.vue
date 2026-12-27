<script setup lang="ts">
// Home's hero on the logo's orange. Without slides (Home page → "Slides" in WordPress empty) it is
// the intro alone, exactly as before. With slides it becomes a Flickity slider (as on
// russellgordon.com, FlickityCarousel.vue): the intro first, then the photos of the building.
// The neighbouring slides peek in at both edges and fade into the orange, a hint that there is
// more to either side. Drag/swipe, the arrow buttons, the dots or the keyboard arrows move it.
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { PageDetail } from '#shared/types/wp'

const props = defineProps<{ page: PageDetail }>()

const count = computed(() => props.page.slides.length + 1)
const current = ref(0)
const ready = ref(false)
const carousel = ref<{ next: () => void, previous: () => void, select: (i: number) => void }>()

const flickityOptions = {
  cellAlign: 'center' as const,
  wrapAround: true,
  setGallerySize: false, // the height is set in CSS (--slide-h), the same for every slide
  prevNextButtons: false,
  pageDots: false,
  accessibility: true, // ← → keys when the slider has focus
}
const cellsKey = computed(() => props.page.slides.map((s) => s.img.src).join('|'))
const label = (i: number) => (i === 0 ? 'Introduction' : props.page.slides[i - 1]!.img.alt || `Photo ${i}`)
</script>

<template>
  <section class="bg-orange text-ink">
    <div v-if="!page.slides.length" class="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-8 md:pt-16 md:pb-24">
      <HomeHeroIntro :page="page" />
    </div>

    <div
      v-else
      class="home-slider relative pt-8 pb-8 md:pt-12 md:pb-10"
      role="region"
      aria-roledescription="carousel"
      aria-label="Introduction and photos of the building"
    >
      <FlickityCarousel
        ref="carousel"
        :options="flickityOptions"
        :cells-key="cellsKey"
        class="h-(--slide-h)"
        @ready="ready = true"
        @select="current = $event"
      >
        <div class="slide px-1 md:px-8" role="group" aria-roledescription="slide" :aria-label="`1 of ${count}`">
          <HomeHeroIntro :page="page" in-slider />
        </div>
        <figure
          v-for="(s, i) in page.slides"
          :key="s.img.src"
          class="slide photo flex flex-col"
          role="group"
          aria-roledescription="slide"
          :aria-label="`${i + 2} of ${count}`"
        >
          <BlurImg :img="s.img" sizes="80vw" loading="lazy" class="block min-h-0 w-full flex-1 overflow-hidden object-cover [&_img]:h-full [&_img]:w-full [&_img]:object-cover" />
          <!-- Under the photo, flush left; the space is kept when a photo has no caption, so every
               photo is the same height. -->
          <!-- eslint-disable-next-line vue/no-v-html -- the Media Library caption (photo credit), from the CMS -->
          <figcaption class="caption mt-2 line-clamp-2 text-left text-sm text-ink" v-html="s.captionHtml" />
        </figure>
      </FlickityCarousel>

      <!-- The neighbours' edges fade into the orange (decoration only; clicks pass through). -->
      <div class="edge pointer-events-none absolute inset-y-0 left-0 z-10 bg-linear-to-r from-orange to-orange/0" aria-hidden="true" />
      <div class="edge pointer-events-none absolute inset-y-0 right-0 z-10 bg-linear-to-l from-orange to-orange/0" aria-hidden="true" />

      <div class="mt-6 flex items-center justify-center gap-2" :class="!ready && 'invisible'">
        <Button variant="ghost" size="icon-lg" class="text-ink hover:bg-ink/10 hover:text-ink" aria-label="Previous slide" @click="carousel?.previous()">
          <ChevronLeft class="size-7" aria-hidden="true" />
        </Button>
        <ul class="flex items-center gap-1">
          <li v-for="i in count" :key="i">
            <button
              type="button"
              class="grid size-6 place-items-center rounded-full"
              :aria-label="`Slide ${i} of ${count}: ${label(i - 1)}`"
              :aria-current="current === i - 1 ? 'true' : undefined"
              @click="carousel?.select(i - 1)"
            >
              <span class="block size-2.5 rounded-full bg-ink transition-opacity" :class="current === i - 1 ? 'opacity-100' : 'opacity-30 hover:opacity-60'" />
            </button>
          </li>
        </ul>
        <Button variant="ghost" size="icon-lg" class="text-ink hover:bg-ink/10 hover:text-ink" aria-label="Next slide" @click="carousel?.next()">
          <ChevronRight class="size-7" aria-hidden="true" />
        </Button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* One width and height for every slide; what's left of the screen shows the neighbours. */
.home-slider {
  --cell-w: 80vw;
  --gap: 0.75rem;
  --slide-h: 34rem;
}
@media (min-width: 768px) {
  .home-slider {
    --cell-w: min(80vw, 72rem);
    --gap: 2rem;
    --slide-h: 34rem;
  }
}
.home-slider :deep(.slide) {
  width: var(--cell-w);
  height: var(--slide-h);
  margin-right: var(--gap);
}
/* Before Flickity starts (the HTML on a reload), centre the first slide as Flickity will. */
.home-slider :deep(.flickity-carousel:not(.flickity-enabled)) {
  padding-left: calc((100% - var(--cell-w)) / 2);
}
.home-slider :deep(.caption) {
  min-height: 2.5rem; /* two lines */
}
.home-slider .edge {
  /* Two thirds of the uncovered strip at each side, from the screen edge (owner: the fade's spread
     cut by a third): the inner part of each neighbour shows unfaded; the current slide never is. */
  width: calc((100vw - var(--cell-w)) / 2 * 0.67);
  bottom: 4.5rem; /* not over the arrows and dots */
}
.home-slider :deep(.flickity-viewport) {
  height: 100% !important;
}
</style>
