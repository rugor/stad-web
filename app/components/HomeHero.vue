<script setup lang="ts">
// Home's hero on the logo's orange. Without slides (Home page → "Slides" in WordPress empty) it is
// the intro alone, exactly as before. With slides it becomes a Flickity slider (as on
// russellgordon.com, FlickityCarousel.vue): the intro first, then the photos of the building.
// The neighbouring slides peek in at both edges and fade into the orange, a hint that there is
// more to either side. Drag/swipe, the arrow buttons or the keyboard arrows move it; a counter (2 / 5) shows where you are.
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
</script>

<template>
  <section class="bg-orange text-ink">
    <div v-if="!page.slides.length" class="mx-auto max-w-6xl px-4 pt-10 pb-16 md:px-8 md:pt-16 md:pb-24">
      <HomeHeroIntro :page="page" />
    </div>

    <div
      v-else
      class="home-slider relative pt-2 md:pt-3"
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
               on the slide's bottom edge. Images only: no captions in the hero (owner). -->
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
          </figure>
        </FlickityCarousel>

        <!-- The neighbours' edges fade into the orange (decoration only; clicks pass through). -->
        <div class="edge pointer-events-none absolute inset-y-0 left-0 z-10 bg-linear-to-r from-orange to-orange/0" aria-hidden="true" />
        <div class="edge pointer-events-none absolute inset-y-0 right-0 z-10 bg-linear-to-l from-orange to-orange/0" aria-hidden="true" />

        <!-- Arrows over the fades, level with the middle of the slides. -->
        <Button variant="ghost" size="icon-lg" class="arrow absolute left-0 z-20 size-9 md:size-14 lg:size-16 -translate-y-1/2 text-ink hover:bg-ink/10 hover:text-ink md:left-1 lg:left-4" :class="!ready && 'invisible'" aria-label="Previous slide" @click="carousel?.previous()">
          <ChevronLeft class="size-9 md:size-12 lg:size-14" aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-lg" class="arrow absolute right-0 z-20 size-9 md:size-14 lg:size-16 -translate-y-1/2 text-ink hover:bg-ink/10 hover:text-ink md:right-1 lg:right-4" :class="!ready && 'invisible'" aria-label="Next slide" @click="carousel?.next()">
          <ChevronRight class="size-9 md:size-12 lg:size-14" aria-hidden="true" />
        </Button>
      </div>

      <!-- Where you are, e.g. "2 / 5" (read out as "Slide 2 of 5"), with the same space above and
           below: the slides' content ends at their bottom edge (see .slide.photo). -->
      <p class="counter py-3 text-center font-display text-sm leading-none tracking-wide tabular-nums" :class="!ready && 'invisible'" aria-live="polite" aria-atomic="true">
        <span class="sr-only">Slide </span>{{ current + 1 }}<span aria-hidden="true"> / </span><span class="sr-only"> of </span>{{ count }}
      </p>
    </div>
  </section>
</template>

<style scoped>
/* One width and height for every slide; what's left of the screen shows the neighbours. */
.home-slider {
  --cell-w: 80vw;
  --gap: 0.75rem;
  /* Phones: just taller than the first slide's content, so every photo can be that tall too. */
  --slide-h: 19rem;
}
@media (min-width: 768px) {
  .home-slider {
    --cell-w: min(84vw, 80rem);
    --gap: 2rem;
    /* Shorter than the screen under the header, so the page below peeks in (max 36rem). */
    --slide-h: clamp(26rem, calc(100svh - var(--header-h) - 10rem), 36rem);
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
/* Photos: as wide as their proportions allow at the slide height, or narrower when that would be
   wider than a slide. */
.home-slider :deep(.slide.photo) {
  --photo-h: var(--slide-h);
}
.home-slider :deep(.slide.photo) {
  width: auto;
  display: flex;
  flex-direction: column;
  justify-content: center; /* phones: centred, like the first slide */
}
@media (min-width: 768px) {
  .home-slider :deep(.slide.photo) {
    justify-content: flex-end; /* on the slide's bottom edge, so the counter's spacing is exact */
  }
}
.home-slider :deep(.photo-img) {
  display: block;
  width: min(var(--cell-w), var(--photo-h) * var(--ratio));
  aspect-ratio: var(--ratio);
  height: auto;
}
/* Phones: every photo is the slide's height, as on desktop; one wider than the slide is trimmed at
   its sides (centred) rather than shrunk. */
@media (max-width: 767px) {
  .home-slider :deep(.photo-img) {
    height: var(--slide-h);
    aspect-ratio: auto;
    object-fit: cover; /* when the photo has no blur-up wrapper */
  }
  .home-slider :deep(.photo-img img) {
    object-fit: cover;
  }
}
/* With a blur-up placeholder the photo is inside a wrapper (BlurImg): fill it. */
.home-slider :deep(.photo-img img) {
  display: block;
  width: 100%;
  height: 100%;
}
.home-slider .arrow {
  top: calc(var(--slide-h) / 2);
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
