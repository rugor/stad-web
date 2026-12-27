<script setup lang="ts">
// The map of our buildings (PropertiesMap): a dashed outline around 601 + 647 Bute and 1218–1222
// Melville, along the street grid (the buildings' OpenStreetMap footprints plus 4 m, as corners
// [lat, lng]). Shown on any page with Page options → "Show the map of our buildings" on.
const OUTLINE: [number, number][] = [
  [49.2878633, -123.1252352],
  [49.2875643, -123.1247820],
  [49.2878776, -123.1243026],
  [49.2881766, -123.1247558],
]
</script>

<template>
  <PropertiesMap :outline="OUTLINE" label="Proposed Development Site" caption="601 (Stadacona) and 647 Bute Street, and 1218, 1220 and 1222 Melville Street" />
</template>
