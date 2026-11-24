<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import type { GeoJSONSource, Map as MlMap, Marker, Popup } from 'maplibre-gl'
import type { Feature, FeatureCollection, Point, Polygon } from 'geojson'
import {
  MapPinIcon, ListBulletIcon, XMarkIcon, GlobeAsiaAustraliaIcon, FireIcon, CursorArrowRaysIcon, Square3Stack3DIcon, MapIcon, ArrowRightIcon, SunIcon
} from '@heroicons/vue/24/outline'
import { AREA_KEYS, type MapPhoto, type PlaceSummary, type SpeciesRef } from '~/api'
import SearchBox from '~/components/ui/SearchBox.vue'
import SpeciesPicker from '~/components/species/SpeciesPicker.vue'
import HourBars from '~/components/charts/HourBars.vue'
import MonthBars from '~/components/charts/MonthBars.vue'
import LightPlanner from '~/components/light/LightPlanner.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import TripCard from '~/components/trip/TripCard.vue'
import PlaceCard from '~/components/place/PlaceCard.vue'
import { createMap, loadMaplibre } from '~/components/map/maplibre'
import { lightPhase, type LightPhase } from '~/utils/light'
import { sized } from '~/utils/image'

definePageMeta({ layout: 'bare' })

const { t, locale } = useI18n()
const localePath = useLocalePath()
const { formatMonth, speciesName } = useFormat()
const { photoApi, speciesApi, scoutingApi, tripApi, placeApi } = useApi()

/** Popup links are plain HTML — route them through the router instead of reloading. */
const onContainerClick = (e: MouseEvent) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('[data-photo-link]')
  if (!link || e.metaKey || e.ctrlKey) return
  e.preventDefault()
  navigateTo(localePath(`/gallery/${link.dataset.photoLink}`))
}

// Everything that defines the view lives in the URL (shareable, deep-linkable).
const { state: filters, set: setFilters } = useRouteQuery({ species: 0, month: 0, light: '', layer: 'points', at: '', r: 15, tab: 'list', area: '' })
type Layer = 'points' | 'heat' | 'places'
type Tab = 'list' | 'places' | 'scout' | 'trips'
/** 'hotspots' was the old name of the places tab and layer; kept so old links still work. */
const alias = (v: string) => (v === 'hotspots' ? 'places' : v)
const layer = computed(() => alias(filters.value.layer) as Layer)
const tab = computed(() => alias(filters.value.tab) as Tab)

const photos = useQuery({
  queryKey: computed(() => ['photos', 'map', filters.value.species, filters.value.month]),
  queryFn: () => photoApi.map({ speciesId: filters.value.species || undefined, month: filters.value.month || undefined }),
  staleTime: 60_000,
  placeholderData: (prev) => prev,
  enabled: import.meta.client
})
// Curated places: the "Places" tab and map layer.
const places = useQuery({ queryKey: ['places', 'all'], queryFn: () => placeApi.list(), staleTime: 5 * 60_000 })
useServerPrefetch(places)
const listedPlaces = computed(() => (places.data.value ?? []).filter((p) => !filters.value.area || p.area === filters.value.area))
const placeAreas = computed(() => AREA_KEYS.filter((a) => places.data.value?.some((p) => p.area === a)))
const speciesQuery = useQuery({
  queryKey: computed(() => ['species', filters.value.species]),
  queryFn: () => speciesApi.get(filters.value.species),
  enabled: computed(() => filters.value.species > 0)
})
const species = computed<SpeciesRef | null>({
  get: () => (filters.value.species ? (speciesQuery.data.value ?? null) : null),
  set: (s) => setFilters({ species: s?.id ?? 0 })
})
const hasFilters = computed(() => filters.value.species > 0 || filters.value.month > 0 || !!filters.value.light)
if (filters.value.species > 0) useServerPrefetch(speciesQuery)

// ── Scouting point ──
const scoutPoint = computed(() => {
  const [lat, lng] = filters.value.at.split(',').map(Number)
  return filters.value.at && Number.isFinite(lat) && Number.isFinite(lng) ? { lat: lat!, lng: lng! } : null
})
const area = useQuery({
  queryKey: computed(() => ['scout', filters.value.at, filters.value.r]),
  queryFn: () => scoutingApi.area(scoutPoint.value!.lat, scoutPoint.value!.lng, filters.value.r),
  enabled: computed(() => import.meta.client && !!scoutPoint.value)
})
const planDate = ref('')
const scoutMode = ref(false)

// ── Field trips: listed in the panel and pinned on the map while the tab is open ──
const trips = useQuery({ queryKey: ['trips', 'upcoming', 'map'], queryFn: () => tripApi.list({ when: 'upcoming', pageSize: 30 }), staleTime: 60_000, enabled: import.meta.client })
let tripMarkers: Marker[] = []
const syncTrips = async () => {
  for (const m of tripMarkers) m.remove()
  tripMarkers = []
  const m = map.value
  if (!m || !mapReady.value || tab.value !== 'trips') return
  const lib = await loadMaplibre()
  tripMarkers = (trips.data.value?.items ?? []).map((trip) => {
    const el = document.createElement('a')
    el.href = localePath(`/trips/${trip.id}`)
    el.title = trip.title
    el.className = 'grid size-8 place-items-center rounded-full border-[3px] border-white bg-rust-500 text-white shadow-lg transition hover:scale-110'
    el.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" class="size-4"><path d="M5.75 2a.75.75 0 0 1 .75.75V4h7V2.75a.75.75 0 0 1 1.5 0V4h.25A2.75 2.75 0 0 1 18 6.75v8.5A2.75 2.75 0 0 1 15.25 18H4.75A2.75 2.75 0 0 1 2 15.25v-8.5A2.75 2.75 0 0 1 4.75 4H5V2.75A.75.75 0 0 1 5.75 2Zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75Z"/></svg>'
    el.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey) return
      e.preventDefault()
      navigateTo(localePath(`/trips/${trip.id}`))
    })
    return new lib.Marker({ element: el }).setLngLat([trip.longitude, trip.latitude]).addTo(m)
  })
}
const focusTrip = (lat: number, lng: number) => map.value?.flyTo({ center: [lng, lat], zoom: Math.max(map.value.getZoom(), 8), speed: 1.4 })
const scoutAt = (lat: number, lng: number) => setFilters({ at: `${lat.toFixed(4)},${lng.toFixed(4)}`, tab: 'scout' })

// ── List + light filter ──
const LIGHTS: LightPhase[] = ['golden', 'blue', 'day', 'night']
const phaseCache = new Map<number, LightPhase | null>()
const phaseOf = (p: MapPhoto) => {
  if (!phaseCache.has(p.id)) phaseCache.set(p.id, p.takenAt ? lightPhase(new Date(p.takenAt), p.latitude, p.longitude) : null)
  return phaseCache.get(p.id)!
}
const search = ref('')
const visibleIds = ref<Set<number> | null>(null)
const panelOpen = ref(false)
const matches = computed(() => {
  const q = search.value.toLowerCase()
  let all = photos.data.value ?? []
  if (filters.value.light) all = all.filter((p) => phaseOf(p) === filters.value.light)
  return q ? all.filter((p) => p.title.toLowerCase().includes(q) || p.locationName.toLowerCase().includes(q)) : all
})
const listed = computed(() => (visibleIds.value ? matches.value.filter((p) => visibleIds.value!.has(p.id)) : matches.value))
const lightCounts = computed(() => {
  const c: Record<string, number> = {}
  for (const p of photos.data.value ?? []) {
    const ph = phaseOf(p)
    if (ph) c[ph] = (c[ph] ?? 0) + 1
  }
  return c
})

// ── Map ──
const container = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)
const mapReady = ref(false)
const mapError = ref(false)
let popup: Popup | null = null
let scoutMarker: Marker | null = null

const toGeoJSON = (items: MapPhoto[]): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: items.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] }, properties: { id: p.id } }))
})
const placeGeoJSON = (items: PlaceSummary[]): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: items.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] }, properties: { slug: p.slug, count: p.stats.observationCount, species: p.stats.speciesCount } }))
})
const circle = (lat: number, lng: number, km: number): Feature<Polygon> => {
  const pts: [number, number][] = []
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI
    pts.push([lng + (km / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a), lat + (km / 110.57) * Math.sin(a)])
  }
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] }, properties: {} }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const openPopup = async (p: MapPhoto) => {
  if (!map.value) return
  const maplibregl = await loadMaplibre()
  popup?.remove()
  const ph = phaseOf(p)
  popup = new maplibregl.Popup({ offset: 14, maxWidth: '260px' })
    .setLngLat([p.longitude, p.latitude])
    .setHTML(
      `<a href="${esc(localePath(`/gallery/${p.id}`))}" data-photo-link="${p.id}" class="block w-[240px] overflow-hidden rounded-xl font-sans">
        ${p.coverUrl ? `<img src="${esc(sized(p.coverUrl, 500))}" alt="" class="h-36 w-full object-cover" />` : ''}
        <div class="p-3">
          <p class="font-serif text-base font-bold text-ink">${esc(p.title)}</p>
          <p class="mt-1 text-xs text-muted">${esc(p.locationName)}</p>
          ${ph ? `<p class="mt-1 text-[11px] text-ochre-700">${esc(t(`light.phase.${ph}`))}</p>` : ''}
          ${p.locationPrecision === 'APPROX' ? `<p class="mt-1 text-[11px] text-ochre-700">${esc(t('explore.fuzzed'))}</p>` : ''}
          <p class="mt-2 text-xs font-medium text-forest-600">${esc(t('explore.viewPhoto'))}</p>
        </div>
      </a>`
    )
    .addTo(map.value)
}
const focus = (p: MapPhoto) => {
  panelOpen.value = false
  map.value?.flyTo({ center: [p.longitude, p.latitude], zoom: Math.max(map.value.getZoom(), 9), speed: 1.4 })
  openPopup(p)
}
const focusPlace = (p: PlaceSummary) => map.value?.flyTo({ center: [p.longitude, p.latitude], zoom: Math.max(map.value.getZoom(), 8), speed: 1.4 })
const openPlace = (slug: string) => navigateTo(localePath(`/places/${slug}`))
const updateVisible = () => {
  const m = map.value
  if (!m) return
  const b = m.getBounds()
  visibleIds.value = new Set((photos.data.value ?? []).filter((p) => b.contains([p.longitude, p.latitude])).map((p) => p.id))
}
const syncSources = () => {
  const m = map.value
  if (!m || !mapReady.value) return
  ;(m.getSource('photos') as GeoJSONSource | undefined)?.setData(toGeoJSON(matches.value))
  ;(m.getSource('photos-raw') as GeoJSONSource | undefined)?.setData(toGeoJSON(matches.value))
  ;(m.getSource('hotspots') as GeoJSONSource | undefined)?.setData(placeGeoJSON(places.data.value ?? []))
}
const LAYERS: Record<Layer, string[]> = { points: ['clusters', 'cluster-count', 'points'], heat: ['heat'], places: ['hotspot-circles', 'hotspot-count'] }
const applyLayer = () => {
  const m = map.value
  if (!m || !mapReady.value) return
  for (const [key, ids] of Object.entries(LAYERS)) for (const id of ids) m.setLayoutProperty(id, 'visibility', key === layer.value ? 'visible' : 'none')
}
const syncScout = async () => {
  const m = map.value
  if (!m || !mapReady.value) return
  const p = scoutPoint.value
  const src = m.getSource('scout') as GeoJSONSource | undefined
  src?.setData({ type: 'FeatureCollection', features: p ? [circle(p.lat, p.lng, filters.value.r)] : [] })
  if (!p) {
    scoutMarker?.remove()
    scoutMarker = null
    return
  }
  const lib = await loadMaplibre()
  if (!scoutMarker) {
    const el = document.createElement('div')
    el.className = 'size-5 rounded-full border-[3px] border-white bg-rust-500 shadow-[0_0_0_6px_rgba(156,63,43,0.25)]'
    scoutMarker = new lib.Marker({ element: el })
  }
  scoutMarker.setLngLat([p.lng, p.lat]).addTo(m)
}

onMounted(async () => {
  try {
    const { map: m } = await createMap({ container: container.value!, center: scoutPoint.value ? [scoutPoint.value.lng, scoutPoint.value.lat] : [121, 23.7], zoom: scoutPoint.value ? 9 : 1.6, minZoom: 1 }, locale.value)
    map.value = m
    m.addControl(new (await loadMaplibre()).NavigationControl({ showCompass: false }), 'bottom-right')
    m.on('load', () => {
      m.addSource('photos', { type: 'geojson', data: toGeoJSON(matches.value), cluster: true, clusterRadius: 48, clusterMaxZoom: 13 })
      m.addSource('photos-raw', { type: 'geojson', data: toGeoJSON(matches.value) })
      m.addSource('hotspots', { type: 'geojson', data: placeGeoJSON(places.data.value ?? []) })
      m.addSource('scout', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })

      m.addLayer({ id: 'scout-fill', type: 'fill', source: 'scout', paint: { 'fill-color': '#9c3f2b', 'fill-opacity': 0.08 } })
      m.addLayer({ id: 'scout-line', type: 'line', source: 'scout', paint: { 'line-color': '#9c3f2b', 'line-width': 1.5, 'line-dasharray': [2, 2] } })
      m.addLayer({
        id: 'heat',
        type: 'heatmap',
        source: 'photos-raw',
        paint: {
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 1, 18, 9, 40],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 1, 1, 9, 2.5],
          'heatmap-opacity': 0.85,
          'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(79,115,94,0)', 0.2, '#8fb39a', 0.45, '#e0a458', 0.7, '#c47f2c', 1, '#9c3f2b']
        }
      })
      m.addLayer({
        id: 'hotspot-circles',
        type: 'circle',
        source: 'hotspots',
        paint: {
          'circle-color': ['interpolate', ['linear'], ['get', 'species'], 1, '#4f735e', 8, '#c47f2c', 20, '#9c3f2b'],
          'circle-radius': ['interpolate', ['linear'], ['get', 'count'], 1, 12, 15, 20, 60, 32],
          'circle-opacity': 0.82,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff'
        }
      })
      m.addLayer({ id: 'hotspot-count', type: 'symbol', source: 'hotspots', layout: { 'text-field': '{count}', 'text-font': ['Noto Sans Bold'], 'text-size': 12 }, paint: { 'text-color': '#fff' } })
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'photos',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': ['step', ['get', 'point_count'], '#4f735e', 10, '#c47f2c', 30, '#9c3f2b'],
          'circle-radius': ['step', ['get', 'point_count'], 18, 10, 24, 30, 32],
          'circle-stroke-width': 3,
          'circle-stroke-color': 'rgba(255,255,255,0.85)'
        }
      })
      m.addLayer({ id: 'cluster-count', type: 'symbol', source: 'photos', filter: ['has', 'point_count'], layout: { 'text-field': '{point_count_abbreviated}', 'text-font': ['Noto Sans Bold'], 'text-size': 13 }, paint: { 'text-color': '#ffffff' } })
      m.addLayer({ id: 'points', type: 'circle', source: 'photos', filter: ['!', ['has', 'point_count']], paint: { 'circle-color': '#c47f2c', 'circle-radius': 8, 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' } })

      m.on('click', 'clusters', async (e) => {
        const f = e.features?.[0]
        if (!f) return
        const zoom = await (m.getSource('photos') as GeoJSONSource).getClusterExpansionZoom(f.properties!.cluster_id as number)
        m.easeTo({ center: (f.geometry as Point).coordinates as [number, number], zoom })
      })
      m.on('click', 'points', (e) => {
        if (scoutMode.value) return
        const id = e.features?.[0]?.properties?.id as number | undefined
        const p = photos.data.value?.find((x) => x.id === id)
        if (p) openPopup(p)
      })
      m.on('click', 'hotspot-circles', (e) => {
        if (scoutMode.value) return
        const slug = e.features?.[0]?.properties?.slug as string | undefined
        if (slug) openPlace(slug)
      })
      // Scout mode: click anywhere for an area report; inside a curated place, open its page.
      m.on('click', async (e) => {
        if (!scoutMode.value) return
        scoutMode.value = false
        m.getCanvas().style.cursor = ''
        const { lat, lng } = e.lngLat
        const inside = await placeApi.match(lat, lng).then((r) => r.inside.find((p) => p.status === 'CURATED')).catch(() => undefined)
        if (inside) openPlace(inside.slug)
        else scoutAt(lat, lng)
      })
      for (const l of ['clusters', 'points', 'hotspot-circles']) {
        m.on('mouseenter', l, () => !scoutMode.value && (m.getCanvas().style.cursor = 'pointer'))
        m.on('mouseleave', l, () => !scoutMode.value && (m.getCanvas().style.cursor = ''))
      }
      m.on('moveend', updateVisible)
      mapReady.value = true
      applyLayer()
      syncScout()
      updateVisible()
    })
    m.on('error', (e) => console.warn('map error', e.error))
  } catch (err) {
    console.error(err)
    mapError.value = true
  }
})

watch(matches, syncSources)
watch(() => places.data.value, syncSources)
watch(() => photos.data.value, () => {
  phaseCache.clear()
  syncSources()
  updateVisible()
})
watch(layer, applyLayer)
watch(() => [filters.value.at, filters.value.r], syncScout)
watch(scoutMode, (on) => map.value && (map.value.getCanvas().style.cursor = on ? 'crosshair' : ''))
watch([tab, () => trips.data.value, mapReady], syncTrips)
onBeforeUnmount(() => {
  for (const m of tripMarkers) m.remove()
  popup?.remove()
  scoutMarker?.remove()
  map.value?.remove()
})

const bestMonth = computed(() => {
  const m = area.data.value?.months ?? []
  return m.some((v) => v > 0) ? m.indexOf(Math.max(...m)) + 1 : null
})
const newTripLink = computed(() => (scoutPoint.value ? { path: '/trips/new', query: { lat: scoutPoint.value.lat, lng: scoutPoint.value.lng } } : '/trips/new'))

usePageSeo(() => ({ title: t('explore.title'), description: t('explore.metaDesc') }))
</script>

<template>
  <div class="relative flex h-[calc(100dvh-4rem)] overflow-hidden">
    <aside
      class="absolute inset-x-0 bottom-0 z-20 flex max-h-[75%] flex-col rounded-t-3xl bg-paper shadow-2xl transition-transform duration-300 md:static md:z-auto md:max-h-none md:w-[400px] md:translate-y-0 md:rounded-none md:border-r md:border-line md:shadow-none"
      :class="panelOpen ? 'translate-y-0' : 'translate-y-full'"
    >
      <div class="border-b border-line px-5 pt-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="eyebrow">{{ t('explore.eyebrow') }}</p>
            <h1 class="mt-1 text-2xl font-black">{{ t('explore.title') }}</h1>
          </div>
          <button type="button" class="rounded-full p-2 hover:bg-paper-2 md:hidden" :aria-label="t('explore.closeList')" @click="panelOpen = false"><XMarkIcon class="size-5" /></button>
        </div>
        <div class="mt-4 flex gap-5 text-sm" role="tablist">
          <button v-for="k in (['list', 'places', 'scout', 'trips'] as const)" :key="k" type="button" role="tab" :aria-selected="tab === k" class="relative pb-3 font-medium" :class="tab === k ? 'text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-forest-700' : 'text-muted hover:text-ink'" @click="setFilters({ tab: k })">
            {{ t(`explore.tabs.${k}`) }}
          </button>
        </div>
      </div>

      <!-- Observations -->
      <template v-if="tab === 'list'">
        <div class="space-y-3 border-b border-line p-5">
          <SearchBox v-model="search" :placeholder="t('explore.searchPlaceholder')" />
          <SpeciesPicker v-model="species" />
          <div>
            <p class="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink-soft"><SunIcon class="size-4" />{{ t('explore.lightFilter') }}</p>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="l in LIGHTS"
                :key="l"
                type="button"
                class="rounded-full px-2.5 py-1 text-xs ring-1 transition"
                :class="filters.light === l ? 'bg-forest-800 text-paper ring-forest-800' : 'bg-white text-ink-soft ring-line hover:ring-forest-300'"
                :aria-pressed="filters.light === l"
                @click="setFilters({ light: filters.light === l ? '' : l })"
              >
                {{ t(`light.phase.${l}`) }} <span class="opacity-60">{{ lightCounts[l] ?? 0 }}</span>
              </button>
            </div>
          </div>
          <div class="grid grid-cols-6 gap-1">
            <button v-for="m in 12" :key="m" type="button" class="rounded-lg py-1.5 text-xs transition" :class="filters.month === m ? 'bg-forest-800 text-paper' : 'bg-white ring-1 ring-line hover:ring-forest-300'" :aria-pressed="filters.month === m" @click="setFilters({ month: filters.month === m ? 0 : m })">
              {{ formatMonth(m) }}
            </button>
          </div>
          <div class="flex items-center justify-between text-xs text-muted">
            <span>{{ t('explore.inView', { n: listed.length, total: matches.length }) }}</span>
            <button v-if="hasFilters" type="button" class="underline hover:text-ink" @click="setFilters({ species: 0, month: 0, light: '' })">{{ t('common.clearFilters') }}</button>
          </div>
        </div>
        <ul class="flex-1 divide-y divide-line/70 overflow-y-auto">
          <li v-for="p in listed" :key="p.id">
            <button type="button" class="flex w-full items-center gap-3 p-4 text-left transition hover:bg-paper-2/70" @click="focus(p)">
              <img v-if="p.coverUrl" :src="sized(p.coverUrl, 200)" alt="" class="size-16 shrink-0 rounded-lg object-cover" loading="lazy" />
              <div class="min-w-0">
                <p class="truncate font-medium">{{ p.title }}</p>
                <p class="mt-1 flex items-center gap-1 truncate text-xs text-muted"><MapPinIcon class="size-3.5 shrink-0" />{{ p.locationName }}</p>
                <p v-if="phaseOf(p)" class="mt-0.5 text-[11px] text-ochre-700">{{ t(`light.phase.${phaseOf(p)}`) }}</p>
              </div>
            </button>
          </li>
          <li v-if="!listed.length && !photos.isPending.value" class="p-8 text-center text-sm text-muted" v-html="t('explore.emptyArea')" />
        </ul>
      </template>

      <!-- Places -->
      <div v-else-if="tab === 'places'" class="flex-1 overflow-y-auto">
        <div class="space-y-3 border-b border-line p-5">
          <p class="text-xs text-ink-soft">{{ t('explore.placesHint') }}</p>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" class="rounded-full px-2.5 py-1 text-xs ring-1 transition" :class="!filters.area ? 'bg-forest-800 text-paper ring-forest-800' : 'bg-white text-ink-soft ring-line hover:ring-forest-300'" :aria-pressed="!filters.area" @click="setFilters({ area: '' })">{{ t('explore.allAreas') }}</button>
            <button v-for="a in placeAreas" :key="a" type="button" class="rounded-full px-2.5 py-1 text-xs ring-1 transition" :class="filters.area === a ? 'bg-forest-800 text-paper ring-forest-800' : 'bg-white text-ink-soft ring-line hover:ring-forest-300'" :aria-pressed="filters.area === a" @click="setFilters({ area: a })">{{ t(`area.${a}`) }}</button>
          </div>
        </div>
        <ul class="divide-y divide-line/70 p-2">
          <li v-for="p in listedPlaces" :key="p.id" class="flex items-center" @mouseenter="focusPlace(p)">
            <PlaceCard :place="p" compact class="min-w-0 flex-1" />
          </li>
          <li v-if="places.isPending.value" class="space-y-2 p-3"><div v-for="i in 4" :key="i" class="h-16 animate-pulse rounded-lg bg-paper-2" /></li>
        </ul>
      </div>

      <!-- Field trips -->
      <div v-else-if="tab === 'trips'" class="flex-1 space-y-3 overflow-y-auto p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="text-xs text-ink-soft">{{ t('explore.tripsHint') }}</p>
          <NuxtLinkLocale to="/trips/new" class="btn btn-primary btn-sm shrink-0">{{ t('trip.new') }}</NuxtLinkLocale>
        </div>
        <p v-if="trips.data.value && !trips.data.value.items.length" class="rounded-lg bg-paper-2/70 p-4 text-sm text-ink-soft">{{ t('trip.empty.upcoming') }}</p>
        <div v-for="trip in trips.data.value?.items ?? []" :key="trip.id" @mouseenter="focusTrip(trip.latitude, trip.longitude)">
          <TripCard :trip="trip" horizontal compact />
        </div>
        <NuxtLinkLocale to="/trips" class="block pt-2 text-center text-sm text-forest-600 hover:underline">{{ t('explore.allTrips') }}</NuxtLinkLocale>
      </div>

      <!-- Scouting report -->
      <div v-else class="flex-1 overflow-y-auto">
        <div v-if="!scoutPoint" class="p-6 text-center">
          <CursorArrowRaysIcon class="mx-auto size-10 text-forest-500" />
          <p class="mt-3 font-semibold">{{ t('explore.scout.emptyTitle') }}</p>
          <p class="mt-1 text-sm text-ink-soft">{{ t('explore.scout.emptyText') }}</p>
          <button type="button" class="btn btn-primary mt-5" @click="scoutMode = true; panelOpen = false">{{ t('explore.scout.pick') }}</button>
        </div>
        <div v-else class="space-y-6 p-5">
          <div class="flex items-center justify-between gap-2">
            <p class="font-mono text-xs text-muted">{{ scoutPoint.lat.toFixed(3) }}, {{ scoutPoint.lng.toFixed(3) }}</p>
            <div class="flex items-center gap-1 text-xs">
              <span class="text-muted">{{ t('explore.scout.radius') }}</span>
              <button v-for="r in [5, 15, 30]" :key="r" type="button" class="rounded-full px-2 py-0.5" :class="filters.r === r ? 'bg-forest-800 text-paper' : 'bg-white ring-1 ring-line'" @click="setFilters({ r })">{{ r }} km</button>
              <button type="button" class="ml-1 rounded-full p-1 hover:bg-paper-2" :aria-label="t('common.clear')" @click="setFilters({ at: '' })"><XMarkIcon class="size-4" /></button>
            </div>
          </div>

          <div v-if="area.isPending.value" class="space-y-3"><div v-for="i in 3" :key="i" class="h-20 animate-pulse rounded-lg bg-paper-2" /></div>
          <template v-else-if="area.data.value">
            <NuxtLinkLocale v-if="area.data.value.place" :to="`/places/${area.data.value.place.slug}`" class="flex items-center gap-3 rounded-xl bg-forest-800 p-4 text-paper hover:bg-forest-700">
              <MapPinIcon class="size-5 shrink-0" />
              <span class="min-w-0 flex-1 text-sm">{{ t('explore.scout.insidePlace', { name: area.data.value.place.name }) }}</span>
              <ArrowRightIcon class="size-4 shrink-0" />
            </NuxtLinkLocale>
            <dl class="grid grid-cols-3 gap-2 text-center">
              <div class="rounded-lg bg-white py-2.5 ring-1 ring-line"><dd class="text-xl font-bold">{{ area.data.value.photoCount }}</dd><dt class="text-[11px] text-muted">{{ t('explore.scout.records') }}</dt></div>
              <div class="rounded-lg bg-white py-2.5 ring-1 ring-line"><dd class="text-xl font-bold">{{ area.data.value.speciesCount }}</dd><dt class="text-[11px] text-muted">{{ t('explore.scout.species') }}</dt></div>
              <div class="rounded-lg bg-white py-2.5 ring-1 ring-line"><dd class="text-xl font-bold">{{ area.data.value.photographerCount }}</dd><dt class="text-[11px] text-muted">{{ t('explore.scout.photographers') }}</dt></div>
            </dl>
            <p v-if="!area.data.value.photoCount" class="rounded-lg bg-paper-2/70 p-3 text-sm text-ink-soft">{{ t('explore.scout.noRecords') }}</p>
            <template v-else>
              <section>
                <h3 class="text-sm font-semibold">{{ t('explore.scout.whenHours') }}</h3>
                <p class="mb-2 text-xs text-muted">{{ t('explore.scout.whenHoursHint') }}</p>
                <HourBars :values="area.data.value.solarHours" :height="64" />
              </section>
              <section>
                <h3 class="text-sm font-semibold">{{ t('explore.scout.whenMonths') }}</h3>
                <p v-if="bestMonth" class="mb-2 text-xs text-muted">{{ t('explore.scout.bestMonth', { m: formatMonth(bestMonth) }) }}</p>
                <MonthBars :values="area.data.value.months" :height="48" />
              </section>
              <section>
                <h3 class="mb-2 text-sm font-semibold">{{ t('explore.scout.speciesHere') }}</h3>
                <ul class="space-y-2">
                  <li v-for="s in area.data.value.species" :key="s.species.id" class="rounded-lg bg-white p-3 ring-1 ring-line">
                    <div class="flex items-center justify-between gap-2 text-sm">
                      <NuxtLinkLocale :to="`/species/${s.species.id}`" class="font-medium hover:text-forest-600">{{ speciesName(s.species) }}</NuxtLinkLocale>
                      <span class="text-xs text-muted">{{ t('explore.scout.nRecords', { n: s.count }) }}</span>
                    </div>
                    <MonthBars :values="s.months" :height="20" compact class="mt-2" />
                  </li>
                </ul>
              </section>
              <section v-if="area.data.value.lenses.length">
                <h3 class="mb-2 text-sm font-semibold">{{ t('explore.scout.lenses') }}</h3>
                <ul class="space-y-1 text-sm">
                  <li v-for="l in area.data.value.lenses" :key="l.name" class="flex justify-between gap-2">
                    <NuxtLinkLocale :to="{ path: '/gallery', query: l.slug ? { gear: l.slug } : { lens: l.name } }" class="truncate hover:text-forest-600">{{ l.name }}</NuxtLinkLocale>
                    <span class="shrink-0 text-xs text-muted">{{ l.count }}</span>
                  </li>
                </ul>
              </section>
            </template>
            <section class="rounded-xl border border-line bg-white p-4">
              <ClientOnly><LightPlanner v-model:date="planDate" :lat="scoutPoint.lat" :lng="scoutPoint.lng" compact /></ClientOnly>
            </section>
            <div v-if="area.data.value.photos.length" class="grid grid-cols-2 gap-2"><PhotoCard v-for="p in area.data.value.photos.slice(0, 4)" :key="p.id" :photo="p" /></div>
            <NuxtLinkLocale :to="newTripLink" class="btn btn-primary w-full"><MapIcon class="size-4" />{{ t('explore.scout.planTrip') }} <ArrowRightIcon class="size-4" /></NuxtLinkLocale>
            <p class="text-[11px] leading-relaxed text-muted">{{ t('explore.scout.privacy') }}</p>
          </template>
        </div>
      </div>
    </aside>

    <div class="relative flex-1">
      <div class="absolute inset-0"><div ref="container" class="size-full bg-forest-100" @click="onContainerClick" /></div>
      <div v-if="!mapReady && !mapError" class="absolute inset-0 grid place-items-center bg-forest-100"><GlobeAsiaAustraliaIcon class="size-10 animate-pulse text-forest-500" /></div>
      <div v-if="mapError" class="absolute inset-0 grid place-items-center bg-paper-2 p-6 text-center text-sm text-ink-soft">{{ t('explore.loadFailed') }}</div>

      <!-- Map toolbar -->
      <div class="absolute top-4 right-4 left-4 z-10 flex flex-wrap items-start justify-end gap-2 md:left-auto">
        <div class="flex overflow-hidden rounded-full bg-white/95 text-xs font-medium shadow-lg ring-1 ring-black/5 backdrop-blur">
          <button
            v-for="l in ([['points', Square3Stack3DIcon], ['heat', FireIcon], ['places', MapPinIcon]] as const)"
            :key="l[0]"
            type="button"
            class="flex items-center gap-1.5 px-3 py-2 transition"
            :class="layer === l[0] ? 'bg-forest-800 text-paper' : 'text-ink-soft hover:bg-paper-2'"
            :aria-pressed="layer === l[0]"
            @click="setFilters({ layer: l[0] })"
          >
            <component :is="l[1]" class="size-4" />{{ t(`explore.layers.${l[0]}`) }}
          </button>
        </div>
        <button type="button" class="flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-lg ring-1 transition" :class="scoutMode ? 'bg-rust-500 text-white ring-rust-500' : 'bg-white/95 text-ink ring-black/5 hover:bg-white'" @click="scoutMode = !scoutMode">
          <CursorArrowRaysIcon class="size-4" />{{ scoutMode ? t('explore.scout.clickMap') : t('explore.scout.button') }}
        </button>
      </div>
      <p v-if="scoutMode" class="pointer-events-none absolute top-16 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink/85 px-4 py-2 text-xs text-paper shadow-lg">{{ t('explore.scout.clickMapHint') }}</p>

      <button type="button" class="btn btn-primary absolute bottom-6 left-1/2 z-10 -translate-x-1/2 shadow-lg md:hidden" @click="panelOpen = true">
        <ListBulletIcon class="size-5" /> {{ tab === 'scout' && scoutPoint ? t('explore.scout.report') : t('explore.list', { n: listed.length }) }}
      </button>
    </div>
  </div>
</template>
