<script setup lang="ts">
// All posts, newest first. Every post is in the HTML (search engines, no JavaScript); with
// JavaScript the first PER_PAGE show and "Load more" adds the next batch. The number shown is
// kept for the visit, so "back" to the list returns to the same place.
const { data: posts } = await usePostSummaries()
useSeo({ title: 'Posts', description: 'News and updates from the Stadacona Tenants Collective.' }, { path: '/posts/' })
usePageClass('posts')

const shown = useState('posts:shown', () => PER_PAGE.posts)
const hydrated = ref(false)
onMounted(() => (hydrated.value = true))
const visible = computed(() => (hydrated.value ? posts.value.slice(0, shown.value) : posts.value))
const hasMore = computed(() => hydrated.value && shown.value < posts.value.length)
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
      <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <PostCard v-for="p in visible" :key="p.slug" :post="p" />
      </div>
      <div v-if="hasMore" class="mt-10 text-center">
        <Button variant="outline" size="lg" @click="shown += PER_PAGE.posts">Load more</Button>
      </div>
    </div>
  </div>
</template>
