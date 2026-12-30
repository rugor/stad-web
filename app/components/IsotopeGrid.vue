<script setup lang="ts">
// Vue 3 wrapper for isotope-layout@3 (replaces the vueisotope GitHub fork used by the old
// Works.vue). Items are the default slot's elements matching `options.itemSelector`.
// Isotope only runs in the browser; the server renders the items in normal flow.
// Images have width/height, so the layout is right before they load; each loaded image
// still triggers a relayout (as the old @loaded → layout() did) in case a size differs.
import type Isotope from 'isotope-layout'

const props = withDefaults(defineProps<{
  options: Isotope.IsotopeOptions
  /** Change this when the items change (e.g. joined slugs) to rebuild the layout. */
  itemsKey?: string | number
  tag?: string
}>(), { itemsKey: '', tag: 'div' })

const emit = defineEmits<{ ready: [iso: Isotope] }>()

const root = ref<HTMLElement>()
/** Set once Isotope has laid the items out the first time (shows the grid, see below). */
const ready = ref(false)
let iso: Isotope | null = null
let resizeObserver: ResizeObserver | null = null
let alive = true
let frame = 0

/** Coalesce many image loads into one layout per frame. */
function layout() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => iso?.layout())
}

function onImageLoad(e: Event) {
  if ((e.target as HTMLElement).tagName === 'IMG') layout()
}

async function create() {
  if (!root.value || iso) return
  // During a page change this page is built while detached: wait until it's in the document,
  // or Isotope measures zero widths.
  if (isPageEntering()) await waitForPageEnter()
  const { default: IsotopeCtor } = await import('isotope-layout')
  if (!alive || !root.value || iso) return
  // While Isotope switches the items to absolute positioning the grid is briefly 0 px tall,
  // and the browser clamps the scroll position (a restored "back" position was lost on slow
  // devices). Hold the grid's height until Isotope has set its own, and keep the scroll.
  const y = window.scrollY
  root.value.style.minHeight = `${root.value.offsetHeight}px`
  iso = new IsotopeCtor(root.value, props.options)
  root.value.style.minHeight = ''
  if (window.scrollY !== y) window.scrollTo(window.scrollX, y)
  // Re-measure when the grid's width changes (incl. a first measurement taken while hidden).
  let lastWidth = root.value.clientWidth
  resizeObserver = new ResizeObserver(() => {
    const w = root.value?.clientWidth ?? 0
    if (w !== lastWidth) {
      lastWidth = w
      layout()
    }
  })
  resizeObserver.observe(root.value)
  ready.value = true
  emit('ready', iso)
}

function destroy() {
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  resizeObserver = null
  iso?.destroy()
  iso = null
}

onMounted(() => {
  root.value?.addEventListener('load', onImageLoad, true)
  create()
})
onBeforeUnmount(() => {
  alive = false
  const el = root.value
  // During a page change the grid stays on screen while the page fades out: keep its layout.
  whenPageLeft(() => {
    el?.removeEventListener('load', onImageLoad, true)
    destroy()
  })
})
watch(() => props.itemsKey, destroy, { flush: 'pre' })
watch(() => props.itemsKey, () => nextTick(create), { flush: 'post' })

defineExpose({ layout, instance: () => iso })
</script>

<template>
  <component :is="tag" ref="root" class="isotope-grid" :class="{ 'isotope-ready': ready }">
    <slot />
  </component>
</template>

<style>
/* Until Isotope has arranged the items, the HTML shows them in one column; keep the grid
   invisible (its space is kept, so scroll positions still work) and fade it in once laid out.
   Only when JavaScript runs (data-js, app.vue). If the script never arrives, show it after 3 s. */
html[data-js] .isotope-grid:not(.isotope-ready) {
  opacity: 0;
  animation: isotope-reveal 0s 3s forwards;
}

.isotope-grid {
  transition: opacity var(--fade-page) ease;
}

@keyframes isotope-reveal {
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .isotope-grid {
    transition: none;
  }
}
</style>
