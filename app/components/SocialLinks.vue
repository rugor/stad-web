<script setup lang="ts">
// Instagram and TikTok (Site settings in WordPress): logo and handle, always a new tab.
// `compact` (the phone menu, which is narrow) shows the platform's name instead of the long handle.
import { Instagram } from 'lucide-vue-next'

defineProps<{ compact?: boolean }>()

const { data: settings } = await useSettings()
const links = computed(() => [
  { name: 'Instagram', ...settings.value.instagram },
  ...(settings.value.tiktok ? [{ name: 'TikTok', ...settings.value.tiktok }] : []),
])
</script>

<template>
  <ul class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-6" :class="compact && 'sm:flex-col'">
    <li v-for="l in links" :key="l.name">
      <a :href="l.url" target="_blank" rel="noopener" class="inline-flex items-center gap-2 underline-offset-4 hover:underline">
        <Instagram v-if="l.name === 'Instagram'" class="size-5 shrink-0" aria-hidden="true" />
        <!-- TikTok's logo (Simple Icons, CC0); lucide has none. -->
        <svg v-else viewBox="0 0 24 24" class="size-5 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
        </svg>
        <span>{{ compact ? l.name : l.label }}<span class="sr-only"> on {{ l.name }} (opens in a new tab)</span></span>
      </a>
    </li>
  </ul>
</template>
