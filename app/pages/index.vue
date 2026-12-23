<script setup lang="ts">
// Home: the WordPress page "Home" (its tagline, image, button and text) and the latest posts.
const { data: page } = await usePage(PAGE_SLUGS.home)
const { data: posts } = await usePostSummaries()
const latest = computed(() => posts.value.slice(0, HOME_POSTS))
useSeo(() => page.value?.seo, { path: '/' })
usePageClass('home')
</script>

<template>
  <HomeView v-if="page" :page="page" :posts="latest" />
</template>
