<script setup lang="ts">
// The collective's name as in the logo: three stacked lines in black with the raised fist.
// Temporary until the vector logo arrives (then replace with that SVG, same size).
</script>

<template>
  <span class="inline-flex items-center gap-2 text-ink">
    <span class="flex flex-col items-end font-display text-[0.8rem] leading-[0.95] tracking-wider uppercase md:text-[0.95rem]">
      <span>Stadacona</span>
      <span>Tenants</span>
      <span>Collective</span>
    </span>
    <!-- Raised fist (simple silhouette). -->
    <svg viewBox="0 0 24 32" class="h-full w-auto" aria-hidden="true" fill="currentColor">
      <path d="M5 4.5a2 2 0 0 1 4 0V6a2 2 0 0 1 3.4-1.4A2 2 0 0 1 16 4.9a2 2 0 0 1 3.5 1.6V14c0 3-1.3 5.2-3.5 6.5V31H6V21.2C3.4 19.7 2 17.4 2 14.5v-4a2 2 0 0 1 3-1.7Z" />
    </svg>
  </span>
</template>
