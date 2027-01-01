<script setup lang="ts">
// Home (pages/index.vue and /preview/ of the Home page): the hero (HomeHero: the window
// illustration, name and button, plus the building's photos as a slider when there are any),
// the Home page's text, "What we're asking Council" (cards, when on), the latest posts
// and a call to support.
import type { PageDetail, PostSummary } from '#shared/types/wp'

defineProps<{ page: PageDetail, posts: PostSummary[] }>()
</script>

<template>
  <div>
    <HomeHero :page="page" />

    <!-- The Home page's text, on the same left edge as the cards and "Latest"; its headings (h2)
         the same size as theirs. -->
    <section v-if="page.contentHtml.trim()" class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
      <div class="mx-auto max-w-2xl text-center [&_h2]:mt-0 [&_h2]:mb-6 [&_h2]:text-2xl md:[&_h2]:text-3xl">
        <ContentHtml :html="page.contentHtml" />
      </div>
    </section>

    <!-- Home page → Cards, on the page colour like the text above (straight after it); hidden with
         the "Show" switch or when empty. -->
    <section v-if="page.asks" aria-labelledby="asks-heading">
      <div class="mx-auto max-w-6xl px-4 pb-12 md:px-8 md:pb-16" :class="page.contentHtml.trim() ? 'pt-0' : 'pt-12 md:pt-16'">
        <h2 id="asks-heading" class="mb-8 text-center text-2xl md:text-3xl">{{ page.asks.heading }}</h2>
        <ol class="grid gap-6 md:grid-cols-3">
          <li v-for="(a, i) in page.asks.items" :key="i">
            <Card class="h-full gap-3 py-6">
              <CardHeader>
                <h3 class="font-display text-xl text-orange"><span aria-hidden="true">{{ i + 1 }}. </span>{{ a.title }}</h3>
              </CardHeader>
              <CardContent v-if="a.text">
                <p class="text-ink">{{ a.text }}</p>
              </CardContent>
            </Card>
          </li>
        </ol>
      </div>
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
