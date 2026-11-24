<script setup lang="ts">
import { computed } from 'vue'
import { CameraIcon } from '@heroicons/vue/24/outline'
import type { Exif, GearRef } from '~/api'

/** Camera settings shown like a viewfinder readout; body and lens link to the photos taken with them. */
const props = defineProps<{ exif: Exif; camera?: GearRef | null; lens?: GearRef | null }>()
const { t } = useI18n()
const cells = computed(() =>
  [
    { key: 'focal', value: props.exif.focalLength },
    { key: 'aperture', value: props.exif.aperture },
    { key: 'shutter', value: props.exif.shutterSpeed },
    { key: 'iso', value: props.exif.iso ? `ISO ${props.exif.iso}` : null }
  ].filter((c) => c.value)
)
const gearLink = (type: 'lens' | 'camera', name: string, item?: GearRef | null) => ({ path: '/gallery', query: item ? { gear: item.slug } : { [type]: name } })
</script>

<template>
  <div class="overflow-hidden rounded-xl bg-[#14191a] text-[#e6e2d6]">
    <div v-if="cells.length" class="grid grid-cols-4 divide-x divide-white/10 border-b border-white/10">
      <div v-for="c in cells" :key="c.key" class="px-2 py-3 text-center">
        <p class="text-[10px] tracking-wider text-white/50 uppercase">{{ t(`exif.${c.key}`) }}</p>
        <p class="mt-0.5 font-mono text-sm font-semibold text-[#f3d27a]">{{ c.value }}</p>
      </div>
    </div>
    <div class="space-y-1.5 px-4 py-3 text-sm">
      <p v-if="exif.camera" class="flex items-center gap-2">
        <CameraIcon class="size-4 shrink-0 text-white/50" />
        <NuxtLinkLocale :to="gearLink('camera', exif.camera, camera)" class="truncate hover:text-[#f3d27a] hover:underline">{{ exif.camera }}</NuxtLinkLocale>
      </p>
      <p v-if="exif.lens" class="flex items-center gap-2">
        <svg viewBox="0 0 16 16" class="size-4 shrink-0 text-white/50" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.3" /><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.3" /></svg>
        <NuxtLinkLocale :to="gearLink('lens', exif.lens, lens)" class="truncate hover:text-[#f3d27a] hover:underline">{{ exif.lens }}</NuxtLinkLocale>
      </p>
    </div>
  </div>
</template>
