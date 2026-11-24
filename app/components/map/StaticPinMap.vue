<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { Map as MlMap } from 'maplibre-gl'
import { createMap } from './maplibre'

/** Small non-interactive-ish map showing a single location. */
const { locale } = useI18n()
const props = withDefaults(defineProps<{ lat: number; lng: number; zoom?: number }>(), { zoom: 6 })
const el = ref<HTMLDivElement | null>(null)
const map = shallowRef<MlMap | null>(null)

onMounted(async () => {
  const { map: m, maplibregl } = await createMap({
    container: el.value!,
    center: [props.lng, props.lat],
    zoom: props.zoom,
    scrollZoom: false,
    cooperativeGestures: true
  }, locale.value)
  map.value = m
  const pin = document.createElement('div')
  pin.className = 'size-5 rounded-full border-[3px] border-white bg-ochre-500 shadow-lg'
  new maplibregl.Marker({ element: pin }).setLngLat([props.lng, props.lat]).addTo(m)
})
onBeforeUnmount(() => map.value?.remove())
</script>

<template>
  <div ref="el" class="h-56 overflow-hidden rounded-xl bg-forest-100" />
</template>
