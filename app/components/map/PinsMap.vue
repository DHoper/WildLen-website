<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { Map as MlMap, Marker } from 'maplibre-gl'
import { createMap, loadMaplibre } from './maplibre'

/**
 * A map of labelled pins (trips, hotspots…). Emits `select` with the pin id; the
 * `active` pin is highlighted. Fits all pins on load.
 */
export interface Pin {
  id: number | string
  lat: number
  lng: number
  label?: string
}
const props = withDefaults(defineProps<{ pins: Pin[]; active?: number | string | null; height?: string }>(), { active: null, height: '100%' })
const emit = defineEmits<{ select: [id: number | string] }>()
const { locale } = useI18n()

const el = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)
let markers: { id: Pin['id']; marker: Marker; node: HTMLElement }[] = []
// Keep the canvas sized to its container (e.g. sticky panels that grow after mount).
let resizeObserver: ResizeObserver | null = null

const style = (node: HTMLElement, on: boolean) => {
  // Keep MapLibre's own marker classes (positioning) when restyling.
  const keep = [...node.classList].filter((c) => c.startsWith('maplibregl-')).join(' ')
  node.className = `${keep} grid place-items-center rounded-full border-2 border-white shadow-lg transition-[width,height,background-color] duration-200 cursor-pointer text-[11px] font-bold tabular-nums text-white ${on ? 'size-9 bg-ochre-500 z-10 text-xs' : 'size-7 bg-forest-800 hover:bg-forest-600'}`
}

const render = async () => {
  if (!map.value) return
  const lib = await loadMaplibre()
  for (const m of markers) m.marker.remove()
  markers = props.pins.map((p) => {
    const node = document.createElement('button')
    node.type = 'button'
    node.textContent = p.label ?? ''
    style(node, p.id === props.active)
    node.addEventListener('click', (e) => {
      e.stopPropagation()
      emit('select', p.id)
    })
    const marker = new lib.Marker({ element: node }).setLngLat([p.lng, p.lat]).addTo(map.value!)
    return { id: p.id, marker, node }
  })
  await fit()
}

/** Frame all pins. */
const fit = async () => {
  if (!map.value || !props.pins.length) return
  const lib = await loadMaplibre()
  const b = new lib.LngLatBounds()
  for (const p of props.pins) b.extend([p.lng, p.lat])
  map.value.fitBounds(b, { padding: 60, maxZoom: 9, duration: 0 })
}

onMounted(async () => {
  const { map: m } = await createMap({ container: el.value!, center: [121, 23.7], zoom: 2, cooperativeGestures: true }, locale.value)
  map.value = m
  m.on('load', render)
  resizeObserver = new ResizeObserver(() => {
    m.resize()
    fit()
  })
  resizeObserver.observe(el.value!)
})
watch(() => props.pins.map((p) => p.id).join(), render)
watch(
  () => props.active,
  (id) => {
    for (const m of markers) style(m.node, m.id === id)
    // Only pan when the highlighted pin is off-screen; hovering a list shouldn't keep zooming the map.
    const pin = props.pins.find((p) => p.id === id)
    if (pin && map.value && !map.value.getBounds().contains([pin.lng, pin.lat])) map.value.easeTo({ center: [pin.lng, pin.lat] })
  }
)
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  map.value?.remove()
})
</script>

<template>
  <div class="relative overflow-hidden rounded-xl bg-forest-100" :style="{ height }">
    <div class="absolute inset-0"><div ref="el" class="size-full" /></div>
  </div>
</template>
