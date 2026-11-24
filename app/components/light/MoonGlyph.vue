<script setup lang="ts">
import { computed } from 'vue'

/** A small moon drawn from its lit fraction; waxing lights the right side (northern view). */
const props = withDefaults(defineProps<{ illumination: number; waxing: boolean; size?: number }>(), { size: 28 })
const path = computed(() => {
  const r = 10
  const f = Math.min(1, Math.max(0, props.illumination))
  // Terminator ellipse x-radius: from +r (new) through 0 (quarter) to -r (full).
  const rx = Math.abs(1 - 2 * f) * r
  const sweepOuter = props.waxing ? 1 : 0
  const sweepInner = f > 0.5 ? sweepOuter : 1 - sweepOuter
  return `M 12 2 A ${r} ${r} 0 0 ${sweepOuter} 12 22 A ${rx} ${r} 0 0 ${sweepInner} 12 2 Z`
})
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#1f2d3d" opacity="0.18" />
    <path :d="path" fill="#f3e3b5" stroke="#d9c38a" stroke-width="0.5" />
  </svg>
</template>
