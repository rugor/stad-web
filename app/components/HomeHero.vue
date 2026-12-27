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
const ratio = (img: { width: number, height: number }) => (img.width && img.height ? img.width / img.height : 1.5)
const label = (i: number) => (i === 0 ? 'Introduction' : props.page.slides[i - 1]!.img.alt || `Photo ${i}`)
</script>

<template>
  <section class="bg-orange text-ink">
    <div v-if="!page.slides.length" class="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-8 md:pt-16 md:pb-24">
      <HomeHeroIntro :page="page" />
    </div>

    <div
      v-else
      class="home-slider relative pt-4 pb-4 md:pt-6 md:pb-5"
      role="region"
      aria-roledescription="carousel"
      aria-label="Introduction and photos of the building"
    >
      <div class="relative">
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
          <!-- A photo at its own proportions, never cropped: as tall as the slide allows (or as wide),
               centred in the slide's height, its caption underneath. -->
          <figure
            v-for="(s, i) in page.slides"
            :key="s.img.src"
            class="slide photo"
            role="group"
            aria-roledescription="slide"
            :aria-label="`${i + 2} of ${count}`"
          >
            <!-- Sized from the photo's known proportions, so Flickity can place it before it loads. -->
            <BlurImg :img="s.img" sizes="(min-width: 768px) 84vw, 80vw" loading="lazy" class="photo-img" :style="{ '--ratio': ratio(s.img) }" />
            <!-- eslint-disable-next-line vue/no-v-html -- the Media Library caption (photo credit), from the CMS -->
            <figcaption class="caption mt-2 line-clamp-2 text-left text-sm text-ink" v-html="s.captionHtml" />
          </figure>
        </FlickityCarousel>

        <!-- The neighbours' edges fade into the orange (decoration only; clicks pass through). -->
        <div class="edge pointer-events-none absolute inset-y-0 left-0 z-10 bg-linear-to-r from-orange to-orange/0" aria-hidden="true" />
        <div class="edge pointer-events-none absolute inset-y-0 right-0 z-10 bg-linear-to-l from-orange to-orange/0" aria-hidden="true" />

        <!-- Arrows over the fades, level with the middle of the photos. -->
        <Button variant="ghost" size="icon-lg" class="arrow absolute left-0 z-20 size-9 md:size-12 lg:size-14 -translate-y-1/2 text-ink hover:bg-ink/10 hover:text-ink md:left-1 lg:left-4" :class="!ready && 'invisible'" aria-label="Previous slide" @click="carousel?.previous()">
          <ChevronLeft class="size-8 md:size-10 lg:size-12" aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-lg" class="arrow absolute right-0 z-20 size-9 md:size-12 lg:size-14 -translate-y-1/2 text-ink hover:bg-ink/10 hover:text-ink md:right-1 lg:right-4" :class="!ready && 'invisible'" aria-label="Next slide" @click="carousel?.next()">
          <ChevronRight class="size-8 md:size-10 lg:size-12" aria-hidden="true" />
        </Button>
      </div>

      <div class="mt-3 flex items-center justify-center" :class="!ready && 'invisible'">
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
    --cell-w: min(84vw, 80rem);
    --gap: 2rem;
    /* As tall as the screen allows under the header, with room for the dots (max 44rem). */
    --slide-h: clamp(30rem, calc(100svh - var(--header-h) - 5rem), 44rem);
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
/* Photos: as wide as their proportions allow at the photo height (the slide less the caption
   lines), or narrower when that would be wider than a slide. */
.home-slider {
  --caption-h: 3rem; /* gap + two lines */
  --photo-h: calc(var(--slide-h) - var(--caption-h));
}
.home-slider :deep(.slide.photo) {
  width: auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.home-slider :deep(.photo-img) {
  display: block;
  width: min(var(--cell-w), var(--photo-h) * var(--ratio));
  aspect-ratio: var(--ratio);
  height: auto;
}
/* With a blur-up placeholder the photo is inside a wrapper (BlurImg): fill it. */
.home-slider :deep(.photo-img img) {
  display: block;
  width: 100%;
  height: 100%;
}
/* The caption never widens the slide: it wraps at the photo's width. */
.home-slider :deep(.caption) {
  width: 0;
  min-width: 100%;
  min-height: 2.5rem;
}
.home-slider .arrow {
  top: calc(var(--photo-h) / 2);
}
.home-slider .edge {
  /* Two thirds of the uncovered strip at each side, from the screen edge (owner: the fade's spread
     cut by a third): the inner part of each neighbour shows unfaded; the current slide never is. */
  width: calc((100vw - var(--cell-w)) / 2 * 0.67);
}
.home-slider :deep(.flickity-viewport) {
  height: 100% !important;
}
</style>
