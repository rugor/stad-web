<script setup lang="ts">
// A single post (pages/posts/[slug].vue and /preview/).
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import type { PostDetail } from '#shared/types/wp'

defineProps<{ post: PostDetail }>()
const content = ref<HTMLElement | null>(null)
</script>

<template>
  <article :id="`post-${post.id}`" class="mx-auto max-w-3xl px-4 py-10 md:py-16">
    <header class="mb-8 space-y-3">
      <NuxtLink to="/posts/" class="text-sm font-medium text-orange underline-offset-4 hover:underline">← All posts</NuxtLink>
      <h1 class="text-3xl leading-tight md:text-5xl">{{ post.title }}</h1>
      <time :datetime="post.date" class="block text-muted-foreground">{{ formatDate(post.date) }}</time>
    </header>
    <!-- The image viewer shows the featured image first, then the images in the text. -->
    <div ref="content" class="post-content">
      <figure v-if="post.image" class="post-featured mb-10">
        <BlurImg :img="post.image" sizes="(min-width: 768px) 768px, 100vw" fetchpriority="high" class="overflow-hidden rounded-lg" />
        <figcaption v-if="post.imageCaptionHtml" class="mt-3 text-sm text-muted-foreground" v-html="post.imageCaptionHtml" />
      </figure>
      <ContentHtml :html="post.contentHtml" />
    </div>
    <PostLightbox :target="content" :content-key="`${post.image?.src ?? ''}|${post.contentHtml}`" />

    <template v-if="post.older || post.newer">
      <Separator class="my-12" />
      <nav class="grid gap-4 sm:grid-cols-2" aria-label="More posts">
        <Button v-if="post.older" as-child variant="outline" class="h-auto justify-start py-3 whitespace-normal">
          <NuxtLink :to="`/posts/${post.older.slug}/`" rel="prev">
            <ArrowLeft />
            <span><span class="block text-xs text-muted-foreground">Older</span>{{ post.older.title }}</span>
          </NuxtLink>
        </Button>
        <span v-else />
        <Button v-if="post.newer" as-child variant="outline" class="h-auto justify-end py-3 text-right whitespace-normal">
          <NuxtLink :to="`/posts/${post.newer.slug}/`" rel="next">
            <span><span class="block text-xs text-muted-foreground">Newer</span>{{ post.newer.title }}</span>
            <ArrowRight />
          </NuxtLink>
        </Button>
      </nav>
    </template>
  </article>
</template>
