<script setup lang="ts">
import { computed, ref } from 'vue'
import type { LifeList } from '~/api'
import StatusBadge from '~/components/species/StatusBadge.vue'
import { GROUPS } from '~/utils/species'
import { sized } from '~/utils/image'

/** A member's species list: all species or one year's list, with counts per group. */
const props = defineProps<{ list: LifeList }>()
const { t } = useI18n()
const { formatDate, speciesName } = useFormat()

const year = ref<number | null>(null)
const group = ref<string | null>(null)
const inYear = computed(() => (year.value ? props.list.items.filter((e) => e.years.includes(year.value!)) : props.list.items))
const groups = computed(() => {
  const m = new Map<string, number>()
  for (const e of inYear.value) m.set(e.species.group, (m.get(e.species.group) ?? 0) + 1)
  return GROUPS.flatMap((g) => (m.get(g.value) ? [{ ...g, n: m.get(g.value)! }] : []))
})
const shown = computed(() => (group.value ? inYear.value.filter((e) => e.species.group === group.value) : inYear.value))
const pick = (y: number | null) => {
  year.value = y
  group.value = null
}
const chip = 'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition'
const on = 'bg-forest-800 text-paper'
const off = 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'
</script>

<template>
  <div>
    <p class="text-sm text-ink-soft [&_b]:font-serif [&_b]:text-3xl [&_b]:text-ink" v-html="year ? t('profile.life.yearCount', { year, n: inYear.length }) : t('profile.lifeCount', { n: list.items.length })" />
    <div class="mt-4 space-y-3">
      <div v-if="list.byYear.length > 1" class="flex items-center gap-3">
        <span class="w-10 shrink-0 text-xs text-muted sm:w-16">{{ t('profile.life.years') }}</span>
        <div class="scrollbar-none flex gap-2 overflow-x-auto py-1" role="group" :aria-label="t('profile.life.years')">
          <button type="button" :class="[chip, year === null ? on : off]" @click="pick(null)">{{ t('profile.life.allYears') }}</button>
          <button v-for="y in list.byYear" :key="y.year" type="button" :class="[chip, year === y.year ? on : off]" @click="pick(y.year)">
            {{ y.year }}<span class="ml-1.5 text-xs tabular-nums opacity-70">{{ y.species }}</span>
          </button>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <span class="w-10 shrink-0 text-xs text-muted sm:w-16">{{ t('profile.life.groupsShort') }}</span>
        <div class="scrollbar-none flex gap-2 overflow-x-auto py-1" role="group" :aria-label="t('profile.life.groups')">
          <button
            v-for="g in groups"
            :key="g.value"
            type="button"
            :class="[chip, group === g.value ? on : off]"
            :aria-pressed="group === g.value"
            @click="group = group === g.value ? null : g.value"
          >
            {{ t(`species.groups.${g.value}`) }}<span class="ml-1.5 text-xs tabular-nums opacity-70">{{ g.n }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      <NuxtLinkLocale v-for="e in shown" :key="e.species.id" :to="`/species/${e.species.id}`" class="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
        <div class="aspect-square overflow-hidden bg-paper-2">
          <img v-if="e.coverUrl" :src="sized(e.coverUrl, 400)" :alt="speciesName(e.species)" loading="lazy" class="size-full object-cover transition duration-500 group-hover:scale-105" />
        </div>
        <div class="p-3">
          <div class="flex items-center gap-1.5">
            <StatusBadge :status="e.species.status" />
            <span class="truncate text-xs text-muted">{{ t(`species.groups.${e.species.group}`) }}</span>
          </div>
          <p class="mt-1.5 truncate font-bold">{{ speciesName(e.species) }}</p>
          <p class="truncate text-xs text-muted italic">{{ e.species.scientificName }}</p>
          <p class="mt-1.5 text-[11px] text-muted">{{ t('profile.firstRecorded', { date: formatDate(e.firstPhotoAt), n: e.photoCount }, e.photoCount) }}</p>
        </div>
      </NuxtLinkLocale>
    </div>
  </div>
</template>
