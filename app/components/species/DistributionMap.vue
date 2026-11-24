<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { GeoJSONSourceSpecification, Map as MlMap } from 'maplibre-gl'
import type { SpeciesDistribution } from '~/api'
import { createMap } from '~/components/map/maplibre'

/**
 * Small map of where a species was recorded. Points are sized by count; for sensitive species
 * the API only returns coarse grid cells, drawn as shaded squares (never points).
 */
const props = defineProps<{ data: SpeciesDistribution }>()
const { locale } = useI18n()
const el = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)

const features = (): GeoJSONSourceSpecification['data'] => {
  const d = props.data
  if (d.mode === 'points') {
    return {
      type: 'FeatureCollection',
      features: d.points.map((p) => ({ type: 'Feature', properties: { count: p.count }, geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] } }))
    }
  }
  const h = d.cellDeg / 2
  return {
    type: 'FeatureCollection',
    features: d.cells.map((c) => ({
      type: 'Feature',
      properties: { count: c.count },
      geometry: {
        type: 'Polygon',
        coordinates: [[[c.longitude - h, c.latitude - h], [c.longitude + h, c.latitude - h], [c.longitude + h, c.latitude + h], [c.longitude - h, c.latitude + h], [c.longitude - h, c.latitude - h]]]
      }
    }))
  }
}

const coords = () => (props.data.mode === 'points' ? props.data.points : props.data.cells)

onMounted(async () => {
  const pts = coords()
  if (!pts.length || !el.value) return
  const { map: m, maplibregl } = await createMap({ container: el.value, center: [pts[0]!.longitude, pts[0]!.latitude], zoom: 3, scrollZoom: false, cooperativeGestures: true }, locale.value)
  map.value = m
  m.on('load', () => {
    // Interpolation stops must ascend strictly, so the top stop is at least 2.
    const max = Math.max(2, ...pts.map((p) => p.count))
    m.addSource('records', { type: 'geojson', data: features() })
    if (props.data.mode === 'points') {
      m.addLayer({
        id: 'records',
        type: 'circle',
        source: 'records',
        paint: {
          'circle-color': '#3d5d4b',
          'circle-opacity': 0.75,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1,
          // Area grows with the count (radius by square root), capped so dense spots don't swamp the map.
          'circle-radius': ['interpolate', ['linear'], ['sqrt', ['get', 'count']], 1, 4.5, Math.sqrt(max), Math.min(10, 4.5 + Math.sqrt(max) * 1.2)]
        }
      })
    } else {
      m.addLayer({ id: 'records', type: 'fill', source: 'records', paint: { 'fill-color': '#c47f2c', 'fill-opacity': ['interpolate', ['linear'], ['get', 'count'], 1, 0.3, max, 0.7] } })
      m.addLayer({ id: 'records-line', type: 'line', source: 'records', paint: { 'line-color': '#a8661b', 'line-width': 1 } })
    }
    const pad = props.data.mode === 'grid' ? props.data.cellDeg : 0.05
    const bounds = new maplibregl.LngLatBounds()
    for (const p of pts) bounds.extend([p.longitude - pad, p.latitude - pad]).extend([p.longitude + pad, p.latitude + pad])
    m.fitBounds(bounds, { padding: 28, maxZoom: props.data.mode === 'grid' ? 6 : 9, duration: 0 })
  })
})
onBeforeUnmount(() => map.value?.remove())
</script>

<template>
  <div ref="el" class="h-60 overflow-hidden rounded-xl bg-forest-100" />
</template>
