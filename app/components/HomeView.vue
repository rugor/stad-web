<script setup lang="ts">
// Home (pages/index.vue and /preview/ of the Home page): the window illustration with the name
// and tagline beside it on the logo's orange, the main button, the Home page's text, the latest posts and a call to support.
import type { PageDetail, PostSummary } from '#shared/types/wp'

defineProps<{ page: PageDetail, posts: PostSummary[] }>()
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <div class="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-10 pb-16 md:grid-cols-2 md:gap-12 md:px-8 md:pt-16 md:pb-24">
        <!-- The collective's window illustration (public/window.webp, cut out of the orange). -->
        <img src="/window.webp" width="875" height="854" alt="" fetchpriority="high" class="mx-auto block h-auto w-full max-w-xs md:max-w-md" />
        <div class="space-y-6">
          <h1 class="text-4xl leading-[1.05] uppercase md:text-6xl">Stadacona Tenants Collective</h1>
          <p v-if="page.tagline" class="max-w-prose text-lg font-medium md:text-xl">{{ page.tagline }}</p>
          <div class="flex flex-wrap gap-4 pt-2">
            <!-- Text, link and "Open in a new tab" from the Home page's fields. -->
            <Button as-child variant="white" size="xl">
              <a v-if="page.cta.newTab" :href="page.cta.to" target="_blank" rel="noopener">{{ page.cta.label }}</a>
              <a v-else-if="page.cta.external" :href="page.cta.to">{{ page.cta.label }}</a>
              <NuxtLink v-else :to="page.cta.to">{{ page.cta.label }}</NuxtLink>
            </Button>
          </div>
        </div>
      </div>
    </section>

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
      <p class="mx-auto mb-6 max-w-prose text-muted-foreground">Supporting us doesn’t cost anything. Every signature and share helps tenants stay in their homes.</p>
      <Button as-child size="xl">
        <NuxtLink to="/support/">Support the collective</NuxtLink>
      </Button>
    </section>
  </div>
</template>
