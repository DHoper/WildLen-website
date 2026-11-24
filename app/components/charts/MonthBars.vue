<script setup lang="ts">
import { computed } from 'vue'

/** 12 monthly bars; the current month is outlined, the busiest month highlighted. */
const props = withDefaults(defineProps<{ values: number[]; height?: number; compact?: boolean }>(), { height: 64, compact: false })
const { formatMonth } = useFormat()
const now = new Date().getMonth()
const max = computed(() => Math.max(1, ...props.values))
const peak = computed(() => (props.values.some((v) => v > 0) ? props.values.indexOf(Math.max(...props.values)) : -1))
</script>

<template>
  <figure>
    <div class="flex items-end gap-0.5" :style="{ height: `${height}px` }">
      <div v-for="(v, m) in values" :key="m" class="relative flex h-full flex-1 items-end rounded-sm" :class="m === now ? 'bg-ochre-100/70' : 'bg-paper-2/60'" :title="`${formatMonth(m + 1)} · ${v}`">
        <div class="w-full rounded-t-sm" :class="m === peak ? 'bg-ochre-500' : 'bg-forest-500/80'" :style="{ height: v ? `${Math.max(8, (v / max) * 100)}%` : '0' }" />
      </div>
    </div>
    <figcaption v-if="!compact" class="mt-1 flex text-[10px] text-muted">
      <span v-for="m in 12" :key="m" class="flex-1 text-center" :class="m - 1 === now ? 'font-semibold text-ochre-700' : ''">{{ m }}</span>
    </figcaption>
  </figure>
</template>
