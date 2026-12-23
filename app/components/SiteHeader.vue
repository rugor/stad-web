<script setup lang="ts">
// Logo on the left, menu on the right (md and up), menu button on phones that opens the
// off-canvas menu (layouts/default.vue). The header slides with the page when it opens.
import { Menu, X } from 'lucide-vue-next'

defineProps<{ offset: string, menuOpen: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
const route = useRoute()
</script>

<template>
  <header
    id="header"
    class="canvas-sliding fixed inset-x-0 top-0 z-30 h-(--header-h) bg-orange text-ink"
    :style="{ transform: offset }"
  >
    <div class="mx-auto flex h-full max-w-6xl items-center justify-between px-4 md:px-8">
      <NuxtLink to="/" rel="home" aria-label="Stadacona Tenants Collective, home" class="rounded-sm">
        <SiteLogo class="h-12 md:h-14" />
      </NuxtLink>

      <nav class="hidden md:block" aria-label="Main">
        <ul class="flex items-center gap-8">
          <li v-for="item in MENU" :key="item.to">
            <NuxtLink
              :to="item.to"
              class="font-display text-lg tracking-wide underline-offset-8 decoration-2 hover:underline aria-[current=page]:underline"
              :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <Button
        variant="ghost"
        size="icon-lg"
        class="text-ink hover:bg-ink/10 hover:text-ink md:hidden"
        :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
        :aria-expanded="menuOpen"
        aria-controls="mobile-nav"
        @click.stop="emit('toggle')"
      >
        <X v-if="menuOpen" class="size-7" />
        <Menu v-else class="size-7" />
      </Button>
    </div>
  </header>
</template>
