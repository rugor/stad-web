<script setup lang="ts">
// Body HTML from the CMS (editors are trusted), styled by Tailwind Typography.
withDefaults(defineProps<{ html: string, tag?: string }>(), { tag: 'div' })
</script>

<template>
  <!-- eslint-disable vue/no-v-text-v-html-on-component -- `tag` is always a plain HTML element -->
  <component
    :is="tag"
    class="prose prose-neutral max-w-none prose-headings:font-display prose-headings:font-normal prose-a:text-orange prose-a:underline-offset-4 hover:prose-a:text-orange-dark"
    data-allow-mismatch="children"
    v-html="html"
  />
</template>
