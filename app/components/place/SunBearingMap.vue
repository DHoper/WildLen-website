<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl'
import type { Feature, FeatureCollection, LineString, Polygon } from 'geojson'
import SunCalc from 'suncalc'
import { createMap } from '~/components/map/maplibre'
import { hm, localDateIn, sunAzimuth, zonedToUtc } from '~/utils/light'
import { fmtMonthDay } from '~/utils/datetime'

/**
 * The place on a map with the sunrise and sunset bearings for a date: where the light
 * comes from, to plan front-lit or back-lit positions. The slider moves through the year.
 */
const props = defineProps<{ lat: number; lng: number; radiusM: number; timeZone: string }>()
const date = defineModel<string>('date', { default: '' })
const { t, locale } = useI18n()

const year = new Date().getUTCFullYear()
const day = computed(() => date.value || localDateIn(new Date(), props.timeZone))
const dayOfYear = computed({
  get: () => Math.round((Date.parse(`${day.value}T00:00:00Z`) - Date.UTC(Number(day.value.slice(0, 4)), 0, 1)) / 86400_000),
  set: (n: number) => (date.value = new Date(Date.UTC(year, 0, 1) + n * 86400_000).toISOString().slice(0, 10))
})
const noon = computed(() => zonedToUtc(day.value, '12:00', props.timeZone))
const sun = computed(() => {
  const times = SunCalc.getTimes(noon.value, props.lat, props.lng)
  const ok = (d: Date) => !Number.isNaN(d.getTime())
  return {
    rise: ok(times.sunrise) ? { at: times.sunrise, bearing: Math.round(sunAzimuth(times.sunrise, props.lat, props.lng)) } : null,
    set: ok(times.sunset) ? { at: times.sunset, bearing: Math.round(sunAzimuth(times.sunset, props.lat, props.lng)) } : null
  }
})
const time = (d: Date) => hm(d, locale.value, props.timeZone)

/** Point `km` away along a compass bearing (equirectangular; fine at these distances). */
const dest = (bearing: number, km: number): [number, number] => {
  const b = (bearing * Math.PI) / 180
  return [props.lng + (km * Math.sin(b)) / (111.32 * Math.cos((props.lat * Math.PI) / 180)), props.lat + (km * Math.cos(b)) / 110.57]
}
const reach = () => Math.max(1.5, (props.radiusM / 1000) * 1.4)
const rays = (): FeatureCollection<LineString> => ({
  type: 'FeatureCollection',
  features: (['rise', 'set'] as const).flatMap((k) => {
    const s = sun.value[k]
    return s ? [{ type: 'Feature' as const, properties: { kind: k }, geometry: { type: 'LineString' as const, coordinates: [[props.lng, props.lat], dest(s.bearing, reach())] } }] : []
  })
})
const area = (): Feature<Polygon> => {
  const pts: [number, number][] = []
  for (let i = 0; i <= 64; i++) pts.push(dest((i / 64) * 360, props.radiusM / 1000))
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pts] } }
}

const el = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)
onMounted(async () => {
  const { map: m, maplibregl } = await createMap({ container: el.value!, center: [props.lng, props.lat], zoom: 9, cooperativeGestures: true }, locale.value)
  map.value = m
  m.on('load', () => {
    m.addSource('area', { type: 'geojson', data: area() })
    m.addSource('rays', { type: 'geojson', data: rays() })
    m.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': '#4f735e', 'fill-opacity': 0.08 } })
    m.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': '#4f735e', 'line-width': 1.5, 'line-dasharray': [2, 2] } })
    m.addLayer({ id: 'rays', type: 'line', source: 'rays', paint: { 'line-color': ['match', ['get', 'kind'], 'rise', '#e0a458', '#9c3f2b'], 'line-width': 3 } })
    const b = new maplibregl.LngLatBounds()
    for (const p of area().geometry.coordinates[0]!) b.extend(p as [number, number])
    m.fitBounds(b, { padding: 36, duration: 0 })
    const pin = document.createElement('div')
    pin.className = 'size-4 rounded-full border-[3px] border-white bg-forest-700 shadow'
    new maplibregl.Marker({ element: pin }).setLngLat([props.lng, props.lat]).addTo(m)
  })
})
watch(sun, () => (map.value?.getSource('rays') as GeoJSONSource | undefined)?.setData(rays()))
onBeforeUnmount(() => map.value?.remove())
</script>

<template>
  <section>
    <div ref="el" class="h-72 overflow-hidden rounded-xl bg-forest-100" />
    <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
      <span class="flex items-center gap-2"><span class="h-1 w-5 rounded bg-ochre-500" />{{ t('place.sun.rise') }} <b class="tabular-nums">{{ sun.rise ? `${sun.rise.bearing}° · ${time(sun.rise.at)}` : '—' }}</b></span>
      <span class="flex items-center gap-2"><span class="h-1 w-5 rounded bg-rust-500" />{{ t('place.sun.set') }} <b class="tabular-nums">{{ sun.set ? `${sun.set.bearing}° · ${time(sun.set.at)}` : '—' }}</b></span>
    </div>
    <label class="mt-3 block text-xs text-muted">
      <span class="flex justify-between"><span>{{ t('place.sun.date') }}</span><span class="font-medium text-ink tabular-nums">{{ fmtMonthDay(new Date(`${day}T00:00:00Z`), locale, 'UTC') }}</span></span>
      <input v-model.number="dayOfYear" type="range" min="0" max="364" class="mt-1 w-full accent-forest-700" />
    </label>
    <p class="mt-2 text-[11px] text-muted">{{ t('place.sun.hint') }}</p>
  </section>
</template>
