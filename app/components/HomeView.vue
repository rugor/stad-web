<script setup lang="ts">
// Home (pages/index.vue and /preview/ of the Home page): the name and tagline on the logo's
// orange, the main button, the Home page's text, the latest posts and a call to support.
import { ArrowRight } from 'lucide-vue-next'
import type { PageDetail, PostSummary } from '#shared/types/wp'

defineProps<{ page: PageDetail, posts: PostSummary[] }>()
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <div class="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-10 pb-16 md:grid-cols-2 md:px-8 md:pt-16 md:pb-24">
        <div class="space-y-6">
          <h1 class="text-4xl leading-[1.05] uppercase md:text-6xl">Stadacona Tenants Collective</h1>
          <p v-if="page.tagline" class="max-w-prose text-lg font-medium md:text-xl">{{ page.tagline }}</p>
          <div class="flex flex-wrap gap-3">
            <Button v-if="page.cta" as-child size="lg" class="bg-ink text-white hover:bg-ink/85">
              <a v-if="page.cta.external" :href="page.cta.to" target="_blank" rel="noopener">{{ page.cta.label }} <ArrowRight /></a>
              <NuxtLink v-else :to="page.cta.to">{{ page.cta.label }} <ArrowRight /></NuxtLink>
            </Button>
            <Button as-child size="lg" variant="outline" class="border-ink bg-transparent text-ink hover:bg-ink/10 hover:text-ink">
              <NuxtLink to="/support/">How to support</NuxtLink>
            </Button>
          </div>
        </div>
        <BlurImg v-if="page.hero" :img="page.hero" sizes="(min-width: 768px) 50vw, 100vw" fetchpriority="high" class="overflow-hidden rounded-lg shadow-lg" />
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
      <Button as-child size="lg">
        <NuxtLink to="/support/">Support the collective</NuxtLink>
      </Button>
    </section>
  </div>
</template>
