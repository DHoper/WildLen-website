<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { MagnifyingGlassIcon, MapPinIcon } from '@heroicons/vue/24/outline'
import { createMap, reverseGeocode, searchPlaces, type Place } from './maplibre'

export interface PickedLocation {
  name: string
  lat: number | null
  lng: number | null
}

/** Search a place or click the map to drop a pin; the name stays editable. */
const model = defineModel<PickedLocation>({ required: true })
defineProps<{ invalid?: boolean }>()

const el = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)
let marker: Marker | null = null
let MarkerCtor: typeof Marker | null = null

const { t, locale } = useI18n()
const query = ref('')
const nameHint = ref('')
const results = ref<Place[]>([])
const searching = ref(false)
let abort: AbortController | null = null
let debounce: ReturnType<typeof setTimeout> | undefined

watch(query, (q) => {
  clearTimeout(debounce)
  abort?.abort()
  if (q.trim().length < 2) {
    results.value = []
    return
  }
  debounce = setTimeout(async () => {
    abort = new AbortController()
    searching.value = true
    try {
      results.value = await searchPlaces(q.trim(), abort.signal, locale.value)
    } catch {
      /* aborted */
    } finally {
      searching.value = false
    }
  }, 500)
})

const placeMarker = (lat: number, lng: number) => {
  if (!map.value || !MarkerCtor) return
  if (!marker) {
    const pin = document.createElement('div')
    pin.className = 'size-6 rounded-full border-4 border-white bg-ochre-500 shadow-lg'
    marker = new MarkerCtor({ element: pin, draggable: true }).setLngLat([lng, lat]).addTo(map.value)
    marker.on('dragend', () => {
      const p = marker!.getLngLat()
      setPoint(p.lat, p.lng, true)
    })
  } else {
    marker.setLngLat([lng, lat])
  }
}

const round = (n: number) => Math.round(n * 1e5) / 1e5

const setPoint = async (lat: number, lng: number, lookupName: boolean, name?: string) => {
  model.value = { ...model.value, lat: round(lat), lng: round(lng), ...(name && { name }) }
  placeMarker(lat, lng)
  nameHint.value = ''
  if (lookupName) {
    const found = await reverseGeocode(lat, lng, locale.value)
    if (found) model.value = { ...model.value, name: found }
    else nameHint.value = t('map.noName')
  }
}

const choose = (p: Place) => {
  results.value = []
  query.value = ''
  setPoint(p.lat, p.lng, false, p.name)
  map.value?.flyTo({ center: [p.lng, p.lat], zoom: 9 })
}

onMounted(async () => {
  const { lat, lng } = model.value
  const { map: m, maplibregl } = await createMap({
    container: el.value!,
    center: lat !== null && lng !== null ? [lng, lat] : [121, 23.7],
    zoom: lat !== null ? 7 : 2
  }, locale.value)
  map.value = m
  MarkerCtor = maplibregl.Marker
  m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
  m.getCanvas().style.cursor = 'crosshair'
  if (lat !== null && lng !== null) placeMarker(lat, lng)
  m.on('click', (e) => setPoint(e.lngLat.lat, e.lngLat.lng, true))
})
// Follow external updates (e.g. GPS read from the photo's EXIF).
watch(
  () => [model.value.lat, model.value.lng] as const,
  ([lat, lng]) => {
    if (lat === null || lng === null || !map.value) return
    const cur = marker?.getLngLat()
    if (cur && Math.abs(cur.lat - lat) < 1e-6 && Math.abs(cur.lng - lng) < 1e-6) return
    placeMarker(lat, lng)
    map.value.flyTo({ center: [lng, lat], zoom: Math.max(map.value.getZoom(), 9) })
    if (!model.value.name) reverseGeocode(lat, lng, locale.value).then((n) => n && !model.value.name && (model.value = { ...model.value, name: n }))
  }
)

onBeforeUnmount(() => map.value?.remove())
</script>

<template>
  <div class="space-y-3">
    <div class="relative">
      <MagnifyingGlassIcon class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
      <input v-model="query" type="search" class="input pl-10" :placeholder="t('map.searchPlaceholder')" @keydown.enter.prevent="results[0] && choose(results[0])" />
      <ul v-if="results.length" class="card absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-auto p-1">
        <li v-for="r in results" :key="`${r.lat},${r.lng}`">
          <button type="button" class="w-full rounded-lg px-3 py-2 text-left hover:bg-paper" @click="choose(r)">
            <span class="block text-sm font-medium">{{ r.name }}</span>
            <span class="block truncate text-xs text-muted">{{ r.fullName }}</span>
          </button>
        </li>
      </ul>
      <span v-else-if="searching" class="absolute top-1/2 right-4 -translate-y-1/2 text-xs text-muted">{{ t('map.searching') }}</span>
    </div>

    <div ref="el" class="h-72 overflow-hidden rounded-xl ring-1" :class="invalid ? 'ring-rust-500' : 'ring-line'" />
    <p class="text-xs text-muted">{{ t('map.hint') }}</p>

    <div>
      <label class="label" for="location-name">{{ t('map.locationName') }}</label>
      <div class="relative">
        <MapPinIcon class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ochre-500" />
        <input
          id="location-name"
          :value="model.name"
          class="input pl-10"
          :class="{ 'input-error': invalid && !model.name }"
          maxlength="120"
          :placeholder="t('map.locationNamePlaceholder')"
          @input="model = { ...model, name: ($event.target as HTMLInputElement).value }"
        />
      </div>
      <p v-if="nameHint" class="mt-1.5 text-xs text-ochre-700">{{ nameHint }}</p>
    </div>
  </div>
</template>
