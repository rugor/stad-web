<script setup lang="ts">
// Logo on the left, menu and search on the right (md and up); on phones the search button and
// the menu button that opens the off-canvas menu (layouts/default.vue). The header slides with
// the page when the menu opens. From md up, a chevron after the menu opens the "More" pages
// (Site settings → Footer links, as in the footer); on phones they're in the phone menu.
import { ChevronDown, Menu, Search, X } from 'lucide-vue-next'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'

defineProps<{ offset: string, menuOpen: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
const route = useRoute()
const searchOpen = useSearchOpen()
const { data: settings } = await useSettings()
const moreOpen = ref(false)
const moreActive = computed(() => settings.value.footer.some((item) => isNavActive(item.to, route.path)))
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
          <li v-if="settings.footer.length" class="-ml-5">
            <DropdownMenuRoot v-model:open="moreOpen" :modal="false">
              <DropdownMenuTrigger as-child>
                <Button
                  variant="ghost"
                  size="icon-lg"
                  class="text-ink hover:bg-ink/10 hover:text-ink data-[state=open]:bg-ink/10"
                  aria-label="More pages"
                >
                  <ChevronDown
                    class="size-6 transition-transform duration-200 motion-reduce:transition-none"
                    :class="moreOpen && 'rotate-180'"
                    :stroke-width="moreActive ? 2.75 : 2"
                    aria-hidden="true"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuPortal>
                <!-- Dark like the phone menu; links styled like its "More" list. -->
                <DropdownMenuContent
                  align="end"
                  :side-offset="6"
                  class="z-40 min-w-48 rounded-md bg-ink py-2 shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none"
                >
                  <DropdownMenuItem v-for="item in settings.footer" :key="item.to" as-child>
                    <NuxtLink
                      :to="item.to"
                      class="block px-5 py-2 font-display text-base tracking-wide text-white/80 outline-none hover:text-orange focus-visible:text-orange data-highlighted:text-orange aria-[current=page]:text-orange"
                      :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
                    >
                      {{ item.label }}
                    </NuxtLink>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenuPortal>
            </DropdownMenuRoot>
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
