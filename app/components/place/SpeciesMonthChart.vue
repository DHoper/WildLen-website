<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PlaceSpeciesRow } from '~/api'

/**
 * Species × month frequency chart (after eBird's bar charts): for each species, the share
 * of the place's records in that month that are of the species. Bar height shows that
 * frequency; months without any record at the place are shaded as "no data".
 */
const props = withDefaults(defineProps<{ rows: PlaceSpeciesRow[]; months: number[]; initial?: number }>(), { initial: 12 })
const { t } = useI18n()
const { formatMonth, speciesName } = useFormat()
const now = new Date().getMonth()
const expanded = ref(false)
const shown = computed(() => (expanded.value ? props.rows : props.rows.slice(0, props.initial)))
const freq = (row: PlaceSpeciesRow, m: number) => (props.months[m] ? row.months[m]! / props.months[m]! : 0)
const LEVELS = [0.05, 0.15, 0.3, 0.5]
/** Discrete heights read better than a continuous scale at this size. */
const level = (f: number) => (f <= 0 ? 0 : LEVELS.filter((l) => f >= l).length + 1)
</script>

<template>
  <div>
    <div class="overflow-x-auto">
      <table class="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr class="text-[11px] text-muted">
            <th class="w-44 pb-2 text-left font-medium">{{ t('place.chart.species') }}</th>
            <th v-for="m in 12" :key="m" class="pb-2 text-center font-medium" :class="m - 1 === now ? 'text-ochre-700' : ''">{{ formatMonth(m) }}</th>
            <th class="w-12 pb-2 text-right font-medium">{{ t('place.chart.records') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in shown" :key="row.species.id" class="group">
            <td class="truncate border-t border-line/60 py-1.5 pr-3">
              <NuxtLinkLocale :to="`/species/${row.species.id}`" class="font-medium hover:text-forest-600">{{ speciesName(row.species) }}</NuxtLinkLocale>
            </td>
            <td v-for="(_, m) in 12" :key="m" class="border-t border-line/60 px-px py-1.5" :class="m === now ? 'bg-ochre-100/50' : ''">
              <div class="flex h-5 items-center" :title="`${speciesName(row.species)} · ${formatMonth(m + 1)} · ${row.months[m]} / ${months[m]}`">
                <div v-if="!months[m]" class="h-px w-full bg-line" />
                <div v-else class="w-full rounded-sm bg-forest-600 transition group-hover:bg-forest-700" :style="{ height: `${[0, 3, 6, 10, 14, 20][level(freq(row, m))]}px` }" />
              </div>
            </td>
            <td class="border-t border-line/60 py-1.5 text-right text-xs text-muted tabular-nums">{{ row.total }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <span class="flex items-center gap-3">
        <span class="flex items-end gap-0.5"><span v-for="h in [3, 6, 10, 14, 20]" :key="h" class="w-2 rounded-sm bg-forest-600" :style="{ height: `${h}px` }" /></span>
        {{ t('place.chart.legend') }}
        <span class="flex items-center gap-1"><span class="h-px w-4 bg-line" />{{ t('place.chart.noData') }}</span>
      </span>
      <button v-if="rows.length > initial" type="button" class="font-medium text-forest-600 hover:underline" @click="expanded = !expanded">
        {{ expanded ? t('place.chart.less') : t('place.chart.all', { n: rows.length }) }}
      </button>
    </div>
  </div>
</template>
