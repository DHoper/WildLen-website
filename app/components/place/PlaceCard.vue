<script setup lang="ts">
import { MapPinIcon } from '@heroicons/vue/24/outline'
import type { PlaceSummary } from '~/api'
import { sized } from '~/utils/image'

/** A place with its cover, region and record counts. `compact`: one-line row for side panels. */
defineProps<{ place: PlaceSummary & { distanceKm?: number }; compact?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <NuxtLinkLocale v-if="compact" :to="`/places/${place.slug}`" class="flex items-center gap-3 rounded-xl p-2 transition hover:bg-paper-2/70">
    <img v-if="place.cover" :src="sized(place.cover.url, 200)" alt="" loading="lazy" class="size-14 shrink-0 rounded-lg object-cover" />
    <span v-else class="grid size-14 shrink-0 place-items-center rounded-lg bg-forest-100"><MapPinIcon class="size-5 text-forest-500" /></span>
    <span class="min-w-0 flex-1">
      <span class="block truncate font-medium">{{ place.name }}</span>
      <span class="block truncate text-xs text-muted">{{ place.region }}<template v-if="place.distanceKm !== undefined"> · {{ t('place.distance', { n: place.distanceKm }) }}</template></span>
      <span class="block text-xs text-ink-soft">{{ t('place.counts', { n: place.stats.observationCount, s: place.stats.speciesCount }, place.stats.observationCount) }}</span>
    </span>
  </NuxtLinkLocale>
  <NuxtLinkLocale v-else :to="`/places/${place.slug}`" class="group block overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)] ring-1 ring-line/60">
    <div class="relative aspect-[16/10] bg-forest-100">
      <img v-if="place.cover" :src="sized(place.cover.url, 700)" :alt="place.name" loading="lazy" class="size-full object-cover transition duration-700 group-hover:scale-105" />
      <span class="absolute top-3 left-3 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur">{{ t(`place.kind.${place.kind}`) }}</span>
      <span v-if="place.cover?.credit" class="absolute right-2 bottom-2 max-w-[70%] truncate rounded bg-black/45 px-1.5 py-0.5 text-[10px] text-white/90">{{ place.cover.license === 'CC0' ? '' : '© ' }}{{ place.cover.credit }}</span>
    </div>
    <div class="p-4">
      <h3 class="font-serif text-lg font-bold group-hover:text-forest-700">{{ place.name }}</h3>
      <p class="mt-0.5 text-xs text-muted">{{ place.region }}</p>
      <p class="mt-2 text-sm text-ink-soft">{{ t('place.counts', { n: place.stats.observationCount, s: place.stats.speciesCount }, place.stats.observationCount) }}</p>
    </div>
  </NuxtLinkLocale>
</template>
