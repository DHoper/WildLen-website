<script setup lang="ts">
import { computed } from 'vue'
import { HOUR_PHASE_HINT } from '~/utils/light'

/**
 * 24 bars (solar hours 0–23) over light-phase bands, so "when animals were photographed"
 * reads together with "what the light was like".
 */
const props = withDefaults(defineProps<{ values: number[]; height?: number; labels?: boolean }>(), { height: 88, labels: true })
const { t } = useI18n()
const max = computed(() => Math.max(1, ...props.values))
const peak = computed(() => (props.values.some((v) => v > 0) ? props.values.indexOf(Math.max(...props.values)) : -1))
const BAND: Record<string, string> = { night: 'bg-[#1f2d3d]/[0.07]', blue: 'bg-[#3d5a80]/[0.12]', golden: 'bg-[#e0a458]/[0.2]', day: 'bg-transparent' }
</script>

<template>
  <figure>
    <div class="flex items-end gap-px" :style="{ height: `${height}px` }" role="img" :aria-label="t('charts.hoursAria', { h: peak })">
      <div v-for="(v, h) in values" :key="h" class="relative flex h-full flex-1 items-end rounded-sm" :class="BAND[HOUR_PHASE_HINT[h]!]" :title="`${String(h).padStart(2, '0')}:00 · ${v}`">
        <div class="w-full rounded-t-sm bg-forest-500 transition-all" :style="{ height: v ? `${Math.max(6, (v / max) * 100)}%` : '0' }" />
      </div>
    </div>
    <figcaption v-if="labels" class="mt-1.5 flex justify-between font-mono text-[10px] text-muted">
      <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
    </figcaption>
  </figure>
</template>
