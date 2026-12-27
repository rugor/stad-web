<script setup lang="ts">
// Logo on the left, menu and search on the right (md and up); on phones the search button and
// the menu button that opens the off-canvas menu (layouts/default.vue). The header slides with
// the page when the menu opens.
import { Menu, Search, X } from 'lucide-vue-next'

defineProps<{ offset: string, menuOpen: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
const route = useRoute()
const searchOpen = useSearchOpen()
const { data: settings } = await useSettings()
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

      <div class="flex items-center gap-1 md:gap-6">
      <nav class="hidden md:block" aria-label="Main">
        <ul class="flex items-center gap-8">
          <li v-for="item in settings.menu" :key="item.to">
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
        class="text-ink hover:bg-ink/10 hover:text-ink"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-controls="search-modal"
        @click="searchOpen = true"
      >
        <Search class="size-6" aria-hidden="true" />
      </Button>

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
    </div>
  </header>
</template>
