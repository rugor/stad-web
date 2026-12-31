<script setup lang="ts">
// An image grid (a page's "Image rows" in WordPress, all rows in order): a masonry layout by
// Isotope (IsotopeGrid.vue, as on russellgordon.com), on the header's grid (logo to search
// button): 2 columns on phones, 3 from tablets up.
// Every photo opens the full-screen viewer (PostLightbox), which cycles through all of them;
// short videos show their cover with a play icon and play in the viewer.
// Quick to load: photos load lazily (the browser fetches each as it nears the screen) and fade in
// over their blurred placeholder; each tile keeps its photo's proportions, so the layout is right
// before anything loads. Isotope's code is fetched only on pages that have a grid.
import type { HeroSlide } from '#shared/types/wp'
import { videoData } from '#shared/utils/normalize'

const props = defineProps<{ images: HeroSlide[] }>()

const grid = ref<HTMLElement | null>(null)
const itemsKey = computed(() => props.images.map((p) => p.video?.src ?? p.img.src).join('|'))
const options = {
  itemSelector: '.grid-item',
  percentPosition: true,
  transitionDuration: 0, // no sliding around on load or resize
  masonry: { columnWidth: '.grid-sizer', gutter: '.gutter-sizer' },
}
const SIZES = '(min-width: 1152px) 368px, (min-width: 768px) 33vw, 50vw'
const ratio = (p: HeroSlide) => (p.img.width && p.img.height ? `${p.img.width} / ${p.img.height}` : '3 / 2')
</script>

<template>
  <div ref="grid" class="image-grid">
    <IsotopeGrid :options="options" :items-key="itemsKey">
      <div class="grid-sizer" aria-hidden="true" />
      <div class="gutter-sizer" aria-hidden="true" />
      <figure v-for="(p, i) in images" :key="p.video?.src ?? p.img.src" class="grid-item">
        <!-- A video: its cover (blur-up like a photo) with a play icon; the viewer plays it. -->
        <span v-if="p.video" class="video-wrap" v-bind="videoData(p.video)">
          <BlurImg :img="p.img" :sizes="SIZES" loading="lazy" :fetchpriority="i < 4 ? 'high' : 'low'" class="tile block w-full" :style="{ aspectRatio: ratio(p) }" />
        </span>
        <BlurImg v-else :img="p.img" :sizes="SIZES" loading="lazy" :fetchpriority="i < 4 ? 'high' : 'low'" class="tile block w-full" :style="{ aspectRatio: ratio(p) }" />
        <!-- For the viewer only (shown under the photo there). -->
        <!-- eslint-disable-next-line vue/no-v-html -- the Media Library caption (photo credit), from the CMS -->
        <figcaption v-if="p.captionHtml" hidden v-html="p.captionHtml" />
      </figure>
    </IsotopeGrid>
    <PostLightbox :target="grid" :content-key="itemsKey" selector=".grid-item img" />
  </div>
</template>

<style scoped>
/* Columns and gaps, read by Isotope from the sizers. */
.image-grid {
  --cols: 2;
  --gap: 0.75rem;
}
@media (min-width: 768px) {
  .image-grid {
    --cols: 3;
    --gap: 1rem;
  }
}
.grid-sizer,
.grid-item {
  width: calc((100% - (var(--cols) - 1) * var(--gap)) / var(--cols));
}
.gutter-sizer {
  width: var(--gap);
}
.grid-item {
  margin: 0 0 var(--gap);
}
/* The photo fills its tile at its own proportions (blur-up wrapper or plain image). */
.image-grid :deep(.tile),
.image-grid :deep(.tile img),
.image-grid :deep(.zoom-wrap) {
  display: block;
  width: 100%;
}
.image-grid :deep(.tile img) {
  height: 100%;
  object-fit: cover;
}
.image-grid :deep(img.tile) {
  height: auto;
}
/* No outline on the photos (also when focus comes back from the viewer). */
.image-grid :deep(.zoom:focus-visible) {
  outline: none;
}
</style>
