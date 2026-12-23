<script setup lang="ts">
const route = useRoute()
const slug = String(route.params.slug)
const { data: post } = await usePost(slug)
useSeo(() => post.value?.seo, () => ({ path: `/posts/${slug}/`, type: 'article', published: post.value?.date }))
usePageClass('single-post')
</script>

<template>
  <PostView v-if="post" :post="post" />
</template>
