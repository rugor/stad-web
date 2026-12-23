<script setup lang="ts">
// A responsive CMS image that fades in over its blurred placeholder (see imgBlurStyle in
// shared/utils/normalize.ts). Images without a placeholder render as a plain <img>.
import type { Img } from '#shared/types/wp'

const props = defineProps<{
  img: Img
  sizes?: string
  /** Defaults to the image's alt text from the CMS. */
  alt?: string
  loading?: 'lazy' | 'eager'
  fetchpriority?: 'high' | 'low' | 'auto'
}>()

const blur = computed(() => imgBlurStyle(props.img))
const attrs = computed(() => ({
  src: props.img.src,
  srcset: props.img.srcset || undefined,
  sizes: props.img.srcset ? props.sizes : undefined,
  width: props.img.width || undefined,
  height: props.img.height || undefined,
  alt: props.alt ?? props.img.alt,
  loading: props.loading,
  fetchpriority: props.fetchpriority,
}))
</script>

<template>
  <!-- "lqip-loaded" is added by the <head> script when the photo loads, possibly before hydration. -->
  <span v-if="blur" class="lqip-wrap" :style="blur">
    <img class="lqip" data-allow-mismatch="class" v-bind="attrs">
  </span>
  <img v-else v-bind="attrs">
</template>
