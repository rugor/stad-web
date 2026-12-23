<script setup lang="ts">
// The collective's Instagram (Site settings in WordPress): logo and handle, always a new tab.
import { Instagram } from 'lucide-vue-next'

const { data: settings } = await useSettings()
const ig = computed(() => settings.value.instagram)
</script>

<template>
  <a :href="ig.url" target="_blank" rel="noopener" class="inline-flex items-center gap-2 underline-offset-4 hover:underline">
    <Instagram class="size-5 shrink-0" aria-hidden="true" />
    <span>{{ ig.label }}<span class="sr-only"> on Instagram (opens in a new tab)</span></span>
  </a>
</template>
