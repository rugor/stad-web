<script setup lang="ts">
// An OpenStreetMap map (Leaflet) with a dashed outline around a group of properties. Leaflet runs
// in the browser only and loads when the map is first shown; the server renders the frame and the
// caption. Scroll-wheel zoom is off, so the page scrolls past the map (zoom with + / − or pinch).
// The outline is the corners (lat, lng) of a rectangle drawn along the street grid.
import 'leaflet/dist/leaflet.css'

const props = withDefaults(defineProps<{
  /** Corners of the outline, [lat, lng], in order. */
  outline: [number, number][]
  /** Shown under the map, and as the map's accessible name. */
  caption: string
  zoom?: number
}>(), { zoom: 18 })

const el = ref<HTMLElement>()
let map: import('leaflet').Map | null = null

onMounted(async () => {
  const L = await import('leaflet')
  if (!el.value) return
  map = L.map(el.value, { scrollWheelZoom: false, zoomControl: true, attributionControl: true })
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map)
  const shape = L.polygon(props.outline, {
    color: '#bd3710', // --stad-orange
    weight: 3,
    dashArray: '8 6',
    fill: true,
    fillColor: '#bd3710',
    fillOpacity: 0.08,
    interactive: false,
  }).addTo(map)
  map.fitBounds(shape.getBounds(), { padding: [48, 48], maxZoom: props.zoom })
})

onBeforeUnmount(() => {
  map?.remove()
  map = null
})
</script>

<template>
  <figure class="properties-map">
    <div ref="el" class="h-72 w-full border border-ink/15 bg-glass md:h-96" role="region" :aria-label="`Map: ${caption}`" />
    <figcaption class="mt-2 text-sm text-muted-foreground">{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
/* Keep Leaflet's panes and controls under the site header and the phone menu. */
.properties-map :deep(.leaflet-pane),
.properties-map :deep(.leaflet-top),
.properties-map :deep(.leaflet-bottom) {
  z-index: 1;
}
.properties-map > div {
  isolation: isolate;
}
</style>
