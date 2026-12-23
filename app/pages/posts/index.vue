<script setup lang="ts">
// All posts, newest first, with category filters (as on germainekoh.com): choose one or more
// categories; posts in any of them show. Every post is in the HTML (search engines, no
// JavaScript); with JavaScript the first PER_PAGE show and "Load more" adds the next batch.
// Changing the filter fades the list out, swaps it while invisible and fades it back in
// (--fade-filter; instant under reduced motion), and starts again from PER_PAGE. The filter and
// the number shown are kept for the visit, so "back" to the list returns to the same place.
import { filterPosts } from '#shared/utils/posts'

const { data: posts } = await usePostSummaries()
const { data: categories } = await useCategories()
useSeo({ title: 'Posts', description: 'News and updates from the Stadacona Tenants Collective.' }, { path: '/posts/' })
usePageClass('posts')

const chosen = useState<string[]>('posts:categories', () => [])
const shown = useState('posts:shown', () => PER_PAGE.posts)
const hydrated = ref(false)
onMounted(() => (hydrated.value = true))

const results = computed(() => filterPosts(posts.value, chosen.value, categories.value))
const list = shallowRef(results.value)
const fading = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
const seconds = (name: string) => Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

watch(results, (next) => {
  shown.value = PER_PAGE.posts
  const out = reduced() ? 0 : seconds('--fade-filter') * 1000
  clearTimeout(timer)
  if (!out) {
    list.value = next
    return
  }
  fading.value = true
  timer = setTimeout(() => {
    list.value = results.value
    fading.value = false
  }, out + 30)
})
onBeforeUnmount(() => clearTimeout(timer))

const visible = computed(() => (hydrated.value ? list.value.slice(0, shown.value) : list.value))
const hasMore = computed(() => hydrated.value && shown.value < list.value.length)
const countLabel = computed(() => `${list.value.length} ${list.value.length === 1 ? 'post' : 'posts'}`)
</script>

<template>
  <div>
    <section class="bg-orange text-ink">
      <div class="mx-auto max-w-6xl px-4 py-12 md:px-8 md:py-16">
        <h1 class="text-4xl uppercase md:text-6xl">Posts</h1>
      </div>
    </section>
    <div class="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-16">
      <p v-if="!posts.length" class="text-muted-foreground">No posts yet.</p>
      <template v-else>
        <div v-if="categories.length" class="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CategoryFilter v-model="chosen" :categories="categories" />
          <p class="text-sm text-muted-foreground" aria-live="polite">{{ countLabel }}</p>
        </div>
        <div class="transition-opacity duration-(--fade-filter)" :class="fading && 'opacity-0'">
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <PostCard v-for="p in visible" :key="p.slug" :post="p" />
          </div>
          <p v-if="!list.length" class="text-muted-foreground">No posts in these categories yet.</p>
          <div v-if="hasMore" class="mt-10 text-center">
            <Button variant="outline" size="lg" @click="shown += PER_PAGE.posts">Load more</Button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
