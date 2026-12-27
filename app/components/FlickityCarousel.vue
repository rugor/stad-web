<script setup lang="ts">
// Vue 3 wrapper for Flickity 3 (replaces vue-flickity). Cells are the default slot's root
// elements. Flickity only runs in the browser; the server renders the cells as plain markup.
// Flickity moves the cells into its own viewport, so it is destroyed before Vue patches them
// (`watch … flush: 'pre'` on `cellsKey`) and on unmount, then re-created.
import type Flickity from 'flickity'

const props = withDefaults(defineProps<{
  options?: Flickity.Options
  /** Change this when the cells change (e.g. a list of slugs) to rebuild the carousel. */
  cellsKey?: string | number
  /** Focus the carousel once ready, so arrow keys work straight away (as the old Home did). */
  autofocus?: boolean
}>(), { options: () => ({}), cellsKey: '', autofocus: false })

const emit = defineEmits<{
  ready: [flkty: Flickity]
  select: [index: number]
}>()

const root = ref<HTMLElement>()
let flkty: Flickity | null = null
let resizeObserver: ResizeObserver | null = null
let alive = true

async function create() {
  if (!root.value || flkty) return
  // During a page change this page is built while detached: wait until it's in the document,
  // or Flickity measures zero widths.
  if (isPageEntering()) await waitForPageEnter()
  const { default: FlickityCtor } = await import('flickity')
  if (!alive || !root.value || flkty) return
  flkty = new FlickityCtor(root.value, props.options)
  flkty.on('select', (index: unknown) => emit('select', Number(index)))
  // Measurements taken while the page was hidden or detached can be zero: re-measure on resize.
  resizeObserver = new ResizeObserver(() => flkty?.resize())
  resizeObserver.observe(root.value)
  if (props.autofocus) root.value.focus({ preventScroll: true })
  emit('ready', flkty)
}

function destroy() {
  resizeObserver?.disconnect()
  resizeObserver = null
  flkty?.destroy()
  flkty = null
}

onMounted(create)
onBeforeUnmount(() => {
  alive = false
  // During a page change the carousel stays on screen while the page fades out: keep it intact.
  whenPageLeft(destroy)
})
watch(() => props.cellsKey, destroy, { flush: 'pre' })
watch(() => props.cellsKey, () => nextTick(create), { flush: 'post' })

defineExpose({
  next: () => flkty?.next(),
  previous: () => flkty?.previous(),
  select: (i: number) => flkty?.select(i),
  selectedIndex: () => flkty?.selectedIndex ?? 0,
  resize: () => flkty?.resize(),
  instance: () => flkty,
})
</script>

<template>
  <div ref="root" class="flickity-carousel">
    <slot />
  </div>
</template>

<style>
/* Before Flickity starts (the server HTML on a reload, until the script loads), lay the cells
   out the way Flickity will: one row, left-aligned, clipped to the carousel. Otherwise they
   stack vertically for a moment. Every carousel on the site aligns cells left (Work's gallery
   centres full-width cells, which is the same thing). */
.flickity-carousel:not(.flickity-enabled) {
  display: flex;
  overflow: hidden;
}

.flickity-carousel:not(.flickity-enabled) > * {
  flex-shrink: 0;
}
</style>
