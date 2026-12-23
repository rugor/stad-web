<script setup lang="ts">
const { data: page } = await usePage(PAGE_SLUGS.support)
useSeo(() => page.value?.seo, { path: '/support/' })
usePageClass('support')
</script>

<template>
  <SupportView v-if="page" :page="page" />
</template>
