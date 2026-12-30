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
      <SocialLinks compact class="mt-10 text-sm text-white/80 [&_a:hover]:text-white" />
    </nav>

    <SiteHeader :offset="offset" :menu-open="open" @toggle="setOpen(!open)" />

    <div class="canvas-sliding relative z-20 flex min-h-dvh flex-col bg-background pt-(--header-h)" :style="open || sliding ? { transform: offset } : undefined">
      <main class="flex-1">
        <slot />
      </main>
      <!-- Not on Unsubscribe: signing up right under unsubscribing would confuse. -->
      <NewsletterForm v-if="!route.path.startsWith('/unsubscribe')" />
      <footer class="bg-ink text-white">
        <div class="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between md:px-8">
          <p class="font-display tracking-wide">Stadacona Tenants Collective</p>
          <SocialLinks class="text-white/80 [&_a:hover]:text-white" />
          <p class="text-white/70">© {{ year }} · <NuxtLink to="/support/" class="underline-offset-4 hover:underline">Support the collective</NuxtLink></p>
        </div>
      </footer>
    </div>
  </div>
</template>
