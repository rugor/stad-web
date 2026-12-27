<script setup lang="ts">
// Home's first panel: the window illustration, the collective's name, the tagline and the main
// button (text, link and "Open in a new tab" from the Home page's fields). Shown on its own, or as
// the slider's first slide (`inSlider`: sized to the slide's fixed height).
import type { PageDetail } from '#shared/types/wp'

defineProps<{ page: PageDetail, inSlider?: boolean }>()
</script>

<template>
  <div class="grid items-center gap-8 md:grid-cols-2 md:gap-12" :class="inSlider && 'h-full content-center gap-6 md:gap-12'">
    <!-- The collective's window illustration (public/window.webp, cut out of the orange). -->
    <img
      src="/window.webp"
      width="875"
      height="854"
      alt=""
      fetchpriority="high"
      class="mx-auto block h-auto w-full"
      :class="inSlider ? 'max-w-52 md:max-w-sm' : 'max-w-xs md:max-w-md'"
    >
    <div class="space-y-6" :class="inSlider && 'space-y-4 md:space-y-6'">
      <h1 class="text-4xl leading-[1.05] uppercase md:text-6xl">Stadacona Tenants Collective</h1>
      <p v-if="page.tagline" class="max-w-prose text-lg font-medium md:text-xl">{{ page.tagline }}</p>
      <div class="flex flex-wrap gap-4 pt-2">
        <Button as-child variant="white" size="xl">
          <a v-if="page.cta.newTab" :href="page.cta.to" target="_blank" rel="noopener">{{ page.cta.label }}</a>
          <a v-else-if="page.cta.external" :href="page.cta.to">{{ page.cta.label }}</a>
          <NuxtLink v-else :to="page.cta.to">{{ page.cta.label }}</NuxtLink>
        </Button>
      </div>
    </div>
  </div>
</template>
