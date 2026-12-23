<script setup lang="ts">
// Any other WordPress page, at /<slug>/.
const route = useRoute()
const slug = String(route.params.slug)
const { data: page } = await usePage(slug)
useSeo(() => page.value?.seo, { path: `/${slug}/` })
usePageClass('page')
</script>

<template>
  <PageView v-if="page" :page="page" />
</template>
