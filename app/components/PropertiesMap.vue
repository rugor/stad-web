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
  /** A label on the outline, always shown (e.g. "Proposed Development Site"). */
  label?: string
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
  if (props.label) shape.bindTooltip(props.label, { permanent: true, direction: 'center', className: 'map-label', opacity: 1 }).openTooltip()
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
/* The outline's label: GT Maru on the site's cream, framed in orange. */
.properties-map :deep(.map-label) {
  padding: 0.25rem 0.6rem;
  border: 2px solid #bd3710;
  border-radius: 0;
  background: #fbf8f4;
  color: #111;
  box-shadow: none;
  font-family: "GT Maru", "Inter", sans-serif;
  font-size: 0.875rem;
  white-space: nowrap;
}
.properties-map :deep(.map-label::before) {
  display: none; /* no pointer: the label sits in the middle of the outline */
}
.properties-map > div {
  isolation: isolate;
}
</style>
