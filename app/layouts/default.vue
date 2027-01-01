<script setup lang="ts">
// Phone menu as on jamesnizam.com: an off-canvas menu on the right. Opening it slides the header
// and the page left by the menu's width (--menu-width, over --menu-slide), uncovering the menu.
// A click outside it, Escape, or choosing a page closes it. From md up the menu is in the header.
const route = useRoute()
const { data: settings } = await useSettings() // the menu (Site settings → Menu)
const DURATION = 350 // = --menu-slide
const open = ref(false)
const sliding = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

const offset = computed(() => (open.value ? 'translateX(calc(-1 * var(--menu-width)))' : ''))

function setOpen(value: boolean) {
  if (value === open.value) return
  clearTimeout(timer)
  open.value = value
  sliding.value = true
  timer = setTimeout(() => (sliding.value = false), DURATION)
}

function onDocClick(e: MouseEvent) {
  if (open.value && !(e.target as Element).closest?.('#mobile-nav')) setOpen(false)
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') setOpen(false)
}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
  clearTimeout(timer)
})
watch(() => route.path, () => setOpen(false))

const year = new Date().getFullYear()
</script>

<template>
  <div class="min-h-dvh overflow-x-clip">
    <!-- For keyboard users: the first Tab shows this; it jumps past the header to the page. -->
    <a
      href="#main"
      class="sr-only rounded-md bg-ink font-display text-base tracking-wide text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-3"
    >Skip to content</a>
    <!-- Shown while open or sliding; under the header and page, which move aside to uncover it. -->
    <nav
      v-show="open || sliding"
      id="mobile-nav"
      class="fixed inset-y-0 right-0 z-10 w-(--menu-width) overflow-y-auto bg-ink px-8 pt-24 md:hidden"
      aria-label="Menu"
    >
      <ul class="space-y-6">
        <li v-for="item in settings.menu" :key="item.to">
          <NuxtLink
            :to="item.to"
            class="font-display text-xl tracking-wide text-white hover:text-orange aria-[current=page]:text-orange"
            :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
            @click="setOpen(false)"
          >
            {{ item.label }}
          </NuxtLink>
        </li>
      </ul>
      <!-- More pages (Site settings → Footer links), under a heading like the footer's "More". -->
      <template v-if="settings.footer.length">
        <h2 id="mobile-more" class="mt-10 mb-4 font-display text-xs tracking-wider text-white/60 uppercase">More</h2>
        <ul class="space-y-4" aria-labelledby="mobile-more">
          <li v-for="item in settings.footer" :key="item.to">
            <NuxtLink
              :to="item.to"
              class="font-display text-base tracking-wide text-white/80 hover:text-orange aria-[current=page]:text-orange"
              :aria-current="isNavActive(item.to, route.path) ? 'page' : undefined"
              @click="setOpen(false)"
            >
              {{ item.label }}
            </NuxtLink>
          </li>
        </ul>
      </template>
      <SocialLinks compact class="mt-10 text-sm text-white/80 [&_a:hover]:text-white" />
    </nav>

    <SiteHeader :offset="offset" :menu-open="open" @toggle="setOpen(!open)" />

    <div class="canvas-sliding relative z-20 flex min-h-dvh flex-col bg-background pt-(--header-h)" :style="open || sliding ? { transform: offset } : undefined">
      <main id="main" tabindex="-1" class="flex-1 scroll-mt-(--header-h) outline-none">
        <slot />
      </main>
      <!-- Not on Unsubscribe: signing up right under unsubscribing would confuse. -->
      <NewsletterForm v-if="!route.path.startsWith('/unsubscribe')" />
      <!-- Footer: the menu's pages (essential) and Site settings → Footer links (more pages). -->
      <footer class="bg-ink text-white">
        <div class="mx-auto grid max-w-6xl gap-8 px-4 pt-10 pb-6 text-sm sm:grid-cols-2 md:grid-cols-[2fr_1fr_1fr] md:px-8">
          <div class="space-y-4">
            <p class="font-display tracking-wide">Stadacona Tenants Collective</p>
            <SocialLinks class="text-white/80 [&_a:hover]:text-white" />
            <ContactEmail footer class="text-white/80" />
          </div>
          <nav aria-labelledby="footer-pages">
            <h2 id="footer-pages" class="mb-3 font-display text-xs tracking-wider text-white/60 uppercase">Pages</h2>
            <ul class="space-y-2">
              <li v-for="item in settings.menu" :key="item.to">
                <NuxtLink :to="item.to" class="text-white/80 underline-offset-4 hover:text-white hover:underline">{{ item.label }}</NuxtLink>
              </li>
            </ul>
          </nav>
          <nav v-if="settings.footer.length" aria-labelledby="footer-more">
            <h2 id="footer-more" class="mb-3 font-display text-xs tracking-wider text-white/60 uppercase">More</h2>
            <ul class="space-y-2">
              <li v-for="item in settings.footer" :key="item.to">
                <NuxtLink :to="item.to" class="text-white/80 underline-offset-4 hover:text-white hover:underline">{{ item.label }}</NuxtLink>
              </li>
            </ul>
          </nav>
        </div>
        <div class="mx-auto max-w-6xl px-4 md:px-8">
          <p class="border-t border-white/10 py-5 text-sm text-white/60">
            © {{ year }} Stadacona Tenants Collective · <NuxtLink to="/support/" class="underline-offset-4 hover:text-white hover:underline">Support the collective</NuxtLink>
          </p>
        </div>
      </footer>
    </div>
  </div>
</template>
