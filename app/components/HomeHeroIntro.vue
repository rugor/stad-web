<script setup lang="ts">
// Home's first panel: the window illustration, the collective's name, the tagline and the main
// button (text, link and "Open in a new tab" from the Home page's fields). Shown on its own, or as
// the slider's first slide (`inSlider`: sized to the slide's fixed height).
import { ArrowUpRight } from 'lucide-vue-next'
import type { PageDetail } from '#shared/types/wp'

defineProps<{ page: PageDetail, inSlider?: boolean }>()
</script>

<template>
  <div class="grid items-center md:grid-cols-2 md:gap-12" :class="inSlider ? 'h-full grid-cols-[5rem_1fr] content-center gap-x-4 gap-y-4 max-[359px]:grid-cols-[4rem_1fr]' : 'gap-8'">
    <!-- The collective's window illustration (WINDOW_IMG: public/window-heart.webp), with blur-up like every photo. -->
    <BlurImg
      :img="WINDOW_IMG"
      fetchpriority="high"
      class="mx-auto block h-auto w-full"
      :class="inSlider ? 'self-start md:max-w-sm' : 'max-w-xs md:max-w-md'"
    />
    <div :class="inSlider ? 'space-y-3 md:space-y-6' : 'space-y-6'">
      <h1 class="leading-[1.05] uppercase md:text-6xl" :class="inSlider ? 'text-2xl max-[359px]:text-xl' : 'text-4xl'">Stadacona Tenants Collective</h1>
      <p v-if="page.tagline" class="max-w-prose font-medium md:text-xl" :class="inSlider ? 'text-base' : 'text-lg'">{{ page.tagline }}</p>
      <div class="flex flex-wrap gap-4 pt-2">
        <Button as-child variant="white" size="xl">
          <!-- Another site: the up-right arrow, as on Support's links. -->
          <a v-if="page.cta.newTab" :href="page.cta.to" target="_blank" rel="noopener">{{ page.cta.label }}<span class="sr-only"> (opens in a new tab)</span><ArrowUpRight v-if="page.cta.external" class="size-5 shrink-0" aria-hidden="true" /></a>
          <a v-else-if="page.cta.external" :href="page.cta.to">{{ page.cta.label }}<ArrowUpRight class="size-5 shrink-0" aria-hidden="true" /></a>
          <NuxtLink v-else :to="page.cta.to">{{ page.cta.label }}</NuxtLink>
        </Button>
      </div>
    </div>
  </div>
</template>
