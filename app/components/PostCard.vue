<script setup lang="ts">
// A post in a list (Posts page, Home): image, date, title and excerpt; the whole card links.
import type { PostSummary } from '#shared/types/wp'

defineProps<{ post: PostSummary, headingLevel?: 'h2' | 'h3' }>()
</script>

<template>
  <Card class="group relative gap-0 overflow-hidden py-0 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring">
    <BlurImg v-if="post.image" :img="post.image" sizes="(min-width: 768px) 33vw, 100vw" loading="lazy" class="aspect-[3/2] w-full object-cover [&_img]:aspect-[3/2] [&_img]:object-cover" />
    <!-- No featured image: the window illustration from Home's hero, small, on the logo's orange. -->
    <div v-else class="flex aspect-[3/2] items-center justify-center bg-orange" aria-hidden="true">
      <BlurImg :img="WINDOW_IMG" loading="lazy" class="aspect-[896/874] h-3/5 [&_img]:h-full [&_img]:w-auto" />
    </div>
    <CardHeader class="gap-2 pt-5">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <time :datetime="post.date" class="text-sm text-muted-foreground">{{ formatDate(post.date) }}</time>
        <Badge v-for="c in post.categories" :key="c.slug" variant="secondary" class="rounded-full">{{ c.name }}</Badge>
      </div>
      <component :is="headingLevel ?? 'h2'" data-slot="card-title" class="font-display text-xl leading-snug">
        <NuxtLink :to="`/posts/${post.slug}/`" class="after:absolute after:inset-0 focus-visible:outline-none group-hover:text-orange">
          {{ post.title }}
        </NuxtLink>
      </component>
    </CardHeader>
    <CardContent class="pb-6">
      <p class="line-clamp-3 text-muted-foreground">{{ post.excerpt }}</p>
    </CardContent>
  </Card>
</template>
