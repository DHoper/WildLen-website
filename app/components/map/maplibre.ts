import type { ExpressionSpecification, Map as MlMap, MapOptions } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

/** Map style URL from runtime config (NUXT_PUBLIC_MAP_STYLE). */
const mapStyle = () => useRuntimeConfig().public.mapStyle || 'https://tiles.openfreemap.org/styles/liberty'

/** Lazily loads maplibre-gl (kept out of the main bundle). */
let workerConfigured = false
export const loadMaplibre = async () => {
  const [mod, worker] = await Promise.all([
    import('maplibre-gl'),
    // maplibre-gl v6 derives its worker URL from its own module URL at runtime, which
    // breaks once bundled. Ship the (self-contained) worker as an asset and point to it.
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?url')
  ])
  // Some bundler setups expose the API on `default`, others on the namespace.
  const lib = (mod as unknown as { default?: typeof mod }).default ?? mod
  if (!workerConfigured) {
    lib.setWorkerUrl(worker.default)
    workerConfigured = true
  }
  return lib
}

/** Show place names in the UI language where the tiles provide them. */
export const localizeLabels = (map: MlMap, locale = 'zh-TW') => {
  // Traditional Chinese only: OSM's generic `name:zh` is usually Simplified (sometimes a
  // "简/繁" pair), so fall back to English rather than mixing scripts on one map.
  const name: ExpressionSpecification =
    locale === 'en'
      ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']]
      : ['coalesce', ['get', 'name:zh-TW'], ['get', 'name:zh-Hant'], ['get', 'name:zh-HK'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']]
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== 'symbol') continue
    const field = map.getLayoutProperty(layer.id, 'text-field')
    if (field && JSON.stringify(field).includes('name')) {
      map.setLayoutProperty(layer.id, 'text-field', name)
    }
  }
}

export const createMap = async (options: Omit<MapOptions, 'style'>, locale = 'zh-TW') => {
  const maplibregl = await loadMaplibre()
  const map = new maplibregl.Map({
    style: mapStyle(),
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
    ...options
  })
  map.touchZoomRotate.disableRotation()
  map.on('style.load', () => localizeLabels(map, locale))
  // Compact attribution starts expanded; collapse it so it doesn't cover small maps.
  map.once('load', () => map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
  return { map, maplibregl }
}

/** Place search via OpenStreetMap Nominatim (free; keep usage light). */
export interface Place {
  name: string
  fullName: string
  lat: number
  lng: number
}

export const searchPlaces = async (q: string, signal?: AbortSignal, lang = 'zh-TW'): Promise<Place[]> => {
  const url = new URL('https://nominatim.openstreetmap.org/search')
  url.search = new URLSearchParams({ q, format: 'jsonv2', limit: '6', 'accept-language': lang }).toString()
  const res = await fetch(url, { signal })
  if (!res.ok) return []
  const rows: { name: string; display_name: string; lat: string; lon: string }[] = await res.json()
  return rows.map((r) => ({
    name: r.name || r.display_name.split(',')[0]!,
    fullName: r.display_name,
    lat: Number(r.lat),
    lng: Number(r.lon)
  }))
}

export const reverseGeocode = async (lat: number, lng: number, lang = 'zh-TW'): Promise<string | null> => {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.search = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', zoom: '10', 'accept-language': lang }).toString()
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const data: { display_name?: string; address?: Record<string, string> } = await res.json()
    const a = data.address ?? {}
    const parts = [a.country, a.state ?? a.county, a.city ?? a.town ?? a.village ?? a.suburb].filter(Boolean)
    return parts.length ? [...new Set(parts)].join(' ') : (data.display_name ?? null)
  } catch {
    return null
  }
}
