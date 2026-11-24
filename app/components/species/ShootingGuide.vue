<script setup lang="ts">
import { computed } from 'vue'
import { MapPinIcon } from '@heroicons/vue/24/outline'
import type { SpeciesDetail } from '~/api'
import AreaSeasons from '~/components/species/AreaSeasons.vue'
import MonthBars from '~/components/species/MonthBars.vue'
import HourBars from '~/components/charts/HourBars.vue'
import { SPECIES_MIN, focalBuckets, medianFocal } from '~/utils/species-guide'

/**
 * Shooting guide, computed from the records (redesign v4 §3.3): when the species is recorded
 * (months per area, local solar hours), the focal lengths used, and the places with most records.
 * Each block has a minimum number of records and is hidden below it; the whole section is
 * hidden when no block qualifies.
 */
const props = defineProps<{ species: SpeciesDetail }>()
const { t } = useI18n()

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const seasonRows = computed(() => (props.species.stats.monthlyByArea ?? []).filter((r) => r.total >= SPECIES_MIN.seasonRow))
// Without any located record the months can only be shown merged (rare: every record hides its location).
const mergedMonths = computed(() => !props.species.stats.monthlyByArea?.length && sum(props.species.stats.monthly) >= SPECIES_MIN.seasonRow)
const hours = computed(() => props.species.guide?.hours ?? [])
const hourTotal = computed(() => sum(hours.value))
const focal = computed(() => props.species.guide?.focalLengths ?? [])
const focalTotal = computed(() => focal.value.reduce((a, f) => a + f.count, 0))
const buckets = computed(() => focalBuckets(focal.value).filter((b) => b.count > 0))
const bucketMax = computed(() => Math.max(1, ...buckets.value.map((b) => b.count)))
const median = computed(() => medianFocal(focal.value))
const places = computed(() => props.species.guide?.places ?? [])
const placeTotal = computed(() => places.value.reduce((a, p) => a + p.count, 0))

const show = computed(() => ({
  season: seasonRows.value.length > 0 || mergedMonths.value,
  hours: hourTotal.value >= SPECIES_MIN.hours,
  focal: focalTotal.value >= SPECIES_MIN.focal,
  places: placeTotal.value >= SPECIES_MIN.places
}))
const any = computed(() => Object.values(show.value).some(Boolean))
</script>

<template>
  <section v-if="any">
    <h2 class="text-2xl font-black">{{ t('species.guide.title') }}</h2>
    <p class="mt-1 text-sm text-muted">{{ t('species.guide.hint') }}</p>
    <div class="mt-6 grid gap-5 md:grid-cols-2">
      <div v-if="show.season" class="card p-5 md:col-span-2">
        <h3 class="mb-4 text-sm font-semibold">{{ t('species.guide.months') }}</h3>
        <AreaSeasons v-if="seasonRows.length" :rows="seasonRows" />
        <MonthBars v-else :monthly="species.stats.monthly" />
      </div>

      <div v-if="show.hours" class="card p-5">
        <h3 class="text-sm font-semibold">{{ t('species.guide.hours') }}</h3>
        <p class="mb-3 text-xs text-muted">{{ t('species.guide.hoursHint', { n: hourTotal }) }}</p>
        <HourBars :values="hours" :height="80" />
      </div>

      <div v-if="show.focal" class="card p-5">
        <div class="flex items-baseline justify-between gap-3">
          <h3 class="text-sm font-semibold">{{ t('species.guide.focal') }}</h3>
          <p v-if="median" class="text-xs text-muted">{{ t('species.guide.median', { mm: median }) }}</p>
        </div>
        <p class="mb-3 text-xs text-muted">{{ t('species.guide.focalHint', { n: focalTotal }) }}</p>
        <ul class="space-y-2">
          <li v-for="b in buckets" :key="b.key" class="grid grid-cols-[8.5rem_minmax(0,1fr)_1.75rem] items-center gap-2 text-sm">
            <span class="text-xs text-ink-soft">{{ t(`style.buckets.${b.key}`) }}</span>
            <span class="h-2 overflow-hidden rounded-full bg-paper-2"><span class="block h-full rounded-full bg-forest-500" :style="{ width: `${(b.count / bucketMax) * 100}%` }" /></span>
            <span class="text-right text-xs text-muted tabular-nums">{{ b.count }}</span>
          </li>
        </ul>
      </div>

      <div v-if="show.places" class="card p-5" :class="{ 'md:col-span-2': show.hours === show.focal }">
        <h3 class="mb-3 text-sm font-semibold">{{ t('species.guide.places') }}</h3>
        <ul class="divide-y divide-line">
          <li v-for="p in places" :key="p.place.id">
            <NuxtLinkLocale :to="`/places/${p.place.slug}`" class="flex items-center gap-3 py-2.5 text-sm hover:text-forest-600">
              <MapPinIcon class="size-4 shrink-0 text-forest-500" />
              <span class="min-w-0 flex-1">
                <span class="block truncate font-medium">{{ p.place.name }}</span>
                <span v-if="p.place.region" class="block truncate text-xs text-muted">{{ p.place.region }}</span>
              </span>
              <span class="shrink-0 text-xs text-muted">{{ t('species.records', { n: p.count }) }}</span>
            </NuxtLinkLocale>
          </li>
        </ul>
      </div>
    </div>
    <p v-if="species.sensitive" class="mt-3 text-xs text-muted">{{ t('species.guide.sensitive') }}</p>
  </section>
</template>
