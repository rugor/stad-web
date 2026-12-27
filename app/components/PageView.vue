<script setup lang="ts">
// Any WordPress page without its own layout (pages/[slug].vue and /preview/): the heading, the
// map of our buildings when the page's "Show the map" is on, then the text.
import type { PageDetail } from '#shared/types/wp'

defineProps<{ page: PageDetail }>()
</script>

<template>
  <article :id="`post-${page.id}`" class="mx-auto max-w-3xl px-4 py-10 md:py-16">
    <h1 class="mb-8 text-3xl leading-tight md:text-5xl">{{ page.title }}</h1>
    <BuildingsMap v-if="page.showMap" class="mb-10" />
    <ContentHtml :html="page.contentHtml" />
  </article>
</template>
