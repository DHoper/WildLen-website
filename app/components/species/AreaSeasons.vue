<script setup lang="ts">
import type { AreaKey } from '~/api'

/**
 * When the species is recorded, one row per area (months in local time there). Seasons are
 * reversed between hemispheres, so areas are never merged into one histogram. Bars share
 * one colour; the current month is outlined.
 */
type Row = { area: AreaKey; months: number[]; total: number }
defineProps<{ rows: Row[] }>()
const { t } = useI18n()
const { formatMonth } = useFormat()
const now = new Date().getMonth()
// A peak is named only when it stands out: at least 2 records, in at most three months.
const peak = (m: number[]) => {
  const max = Math.max(...m)
  const months = m.flatMap((n, i) => (n === max ? [formatMonth(i + 1)] : []))
  return max >= 2 && months.length <= 3 ? months.join(' ') : ''
}
// Scale against at least 4 records, so a month with a single record does not look like a peak.
const max = (m: number[]) => Math.max(4, ...m)
const label = (r: Row) => `${t(`area.${r.area}`)}: ${r.months.map((n, i) => `${formatMonth(i + 1)} ${n}`).join(', ')}`
</script>

<template>
  <div class="space-y-4">
    <figure v-for="r in rows" :key="r.area">
      <figcaption class="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
        <span class="font-semibold text-ink">{{ t(`area.${r.area}`) }}</span>
        <span class="text-muted">{{ t('species.areaRecords', { n: r.total }, r.total) }}<template v-if="peak(r.months)"> · {{ t('species.areaPeak', { months: peak(r.months) }) }}</template></span>
      </figcaption>
      <div class="flex h-14 items-end gap-1 border-b border-line" role="img" :aria-label="label(r)">
        <div v-for="(n, i) in r.months" :key="i" class="flex h-full flex-1 flex-col items-center justify-end" :title="`${formatMonth(i + 1)} · ${n}`">
          <span v-if="n" class="mb-0.5 text-[10px] leading-none text-muted tabular-nums">{{ n }}</span>
          <div
            v-if="n"
            class="w-full rounded-t-[3px] bg-forest-500"
            :class="i === now ? 'outline-2 outline-offset-1 outline-ochre-500' : ''"
            :style="{ height: `${Math.max(12, (n / max(r.months)) * 85)}%` }"
          />
        </div>
      </div>
    </figure>
    <div class="flex gap-1 text-center text-[10px] text-muted">
      <span v-for="i in 12" :key="i" class="flex-1">
        <span class="inline-block min-w-5 rounded px-0.5" :class="i - 1 === now ? 'font-bold text-ink ring-1 ring-ochre-500' : ''">{{ i }}</span>
      </span>
    </div>
    <p v-if="rows.length > 1" class="text-[11px] text-muted">{{ t('species.areaNote') }}</p>
  </div>
</template>
