<script setup lang="ts">
// Home (pages/index.vue and /preview/ of the Home page): the hero (HomeHero: the window
// illustration, name and button, plus the building's photos as a slider when there are any),
// the Home page's text, the latest posts and a call to support.
import type { PageDetail, PostSummary } from '#shared/types/wp'

defineProps<{ page: PageDetail, posts: PostSummary[] }>()
</script>

<template>
  <div>
    <HomeHero :page="page" />

    <section v-if="page.contentHtml.trim()" class="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <ContentHtml :html="page.contentHtml" />
    </section>

    <section v-if="posts.length" class="bg-glass">
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <div class="mb-8 flex items-end justify-between gap-4">
          <h2 class="text-2xl md:text-3xl">Latest</h2>
          <NuxtLink to="/posts/" class="font-medium text-orange underline-offset-4 hover:underline">All posts →</NuxtLink>
        </div>
        <div class="grid gap-6 md:grid-cols-3">
          <PostCard v-for="p in posts" :key="p.slug" :post="p" heading-level="h3" />
        </div>
      </div>
    </section>

    <section class="mx-auto max-w-3xl px-4 py-14 text-center md:py-20">
      <h2 class="mb-4 text-2xl md:text-3xl">Stand with us</h2>
      <p class="mx-auto mb-6 max-w-prose text-muted-foreground">Supporting us doesn’t cost anything.<br>Every <strong class="font-semibold text-ink">signature</strong> and <strong class="font-semibold text-ink">share</strong> helps tenants stay in their homes.</p>
      <Button as-child size="xl">
        <NuxtLink to="/support/">Support the collective</NuxtLink>
      </Button>
    </section>
  </div>
</template>
