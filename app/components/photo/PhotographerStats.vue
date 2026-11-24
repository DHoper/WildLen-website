<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import StateBlock from '~/components/ui/StateBlock.vue'
import HourBars from '~/components/charts/HourBars.vue'
import MonthBars from '~/components/charts/MonthBars.vue'

/** A photographer's habits, derived from the EXIF and time/place of their observations. */
const props = defineProps<{ userId: number }>()
const { t } = useI18n()
const { formatDate } = useFormat()
const { statsApi } = useApi()
const stats = useQuery({ queryKey: computed(() => ['user', props.userId, 'photo-stats']), queryFn: () => statsApi.photographer(props.userId) })
const s = computed(() => stats.data.value)
const bucketMax = computed(() => Math.max(1, ...(s.value?.focalBuckets.map((b) => b.count) ?? [])))
const peakHour = computed(() => {
  const h = s.value?.solarHours ?? []
  return h.some((v) => v > 0) ? h.indexOf(Math.max(...h)) : null
})
</script>

<template>
  <div v-if="stats.isPending.value" class="grid gap-4 md:grid-cols-3"><div v-for="i in 3" :key="i" class="h-48 animate-pulse rounded-xl bg-paper-2" /></div>
  <StateBlock v-else-if="!s?.photoCount" :title="t('style.empty')" />
  <div v-else class="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
    <section class="rounded-xl border border-line bg-white p-5">
      <h3 class="text-sm font-semibold">{{ t('style.summary') }}</h3>
      <dl class="mt-4 grid grid-cols-2 gap-3 text-center">
        <div class="rounded-lg bg-paper-2/60 py-3"><dd class="text-2xl font-bold">{{ s.photoCount }}</dd><dt class="text-xs text-muted">{{ t('style.observations') }}</dt></div>
        <div class="rounded-lg bg-paper-2/60 py-3"><dd class="text-2xl font-bold">{{ s.speciesCount }}</dd><dt class="text-xs text-muted">{{ t('style.species') }}</dt></div>
        <div class="rounded-lg bg-paper-2/60 py-3"><dd class="font-mono text-xl font-bold">{{ s.medianFocalLength ? `${s.medianFocalLength}mm` : '—' }}</dd><dt class="text-xs text-muted">{{ t('style.medianFocal') }}</dt></div>
        <div class="rounded-lg bg-paper-2/60 py-3"><dd class="font-mono text-xl font-bold">{{ peakHour !== null ? `${String(peakHour).padStart(2, '0')}:00` : '—' }}</dd><dt class="text-xs text-muted">{{ t('style.peakHour') }}</dt></div>
      </dl>
      <p v-if="s.firstObservationAt" class="mt-3 text-xs text-muted">{{ t('style.since', { date: formatDate(s.firstObservationAt) }) }}</p>
    </section>

    <section class="rounded-xl border border-line bg-white p-5">
      <h3 class="text-sm font-semibold">{{ t('style.focal') }}</h3>
      <ul class="mt-4 space-y-2">
        <li v-for="b in s.focalBuckets" :key="b.key" class="grid grid-cols-[7.5rem_minmax(0,1fr)_1.5rem] items-center gap-2 text-sm">
          <span class="text-xs text-ink-soft">{{ t(`style.buckets.${b.key}`) }}</span>
          <span class="h-2 overflow-hidden rounded-full bg-paper-2"><span class="block h-full rounded-full bg-forest-500" :style="{ width: `${(b.count / bucketMax) * 100}%` }" /></span>
          <span class="text-right text-xs text-muted">{{ b.count }}</span>
        </li>
      </ul>
    </section>

    <section class="rounded-xl border border-line bg-white p-5">
      <h3 class="text-sm font-semibold">{{ t('style.gear') }}</h3>
      <p class="mt-3 text-[11px] font-semibold tracking-wider text-muted uppercase">{{ t('gallery.bodies') }}</p>
      <ul class="mt-1 space-y-1 text-sm">
        <li v-for="c in s.cameras" :key="c.name" class="flex justify-between gap-2"><NuxtLinkLocale :to="{ path: '/gallery', query: c.slug ? { gear: c.slug } : { camera: c.name } }" class="truncate hover:text-forest-600">{{ c.name }}</NuxtLinkLocale><span class="text-xs text-muted">{{ c.count }}</span></li>
      </ul>
      <p class="mt-3 text-[11px] font-semibold tracking-wider text-muted uppercase">{{ t('gallery.lenses') }}</p>
      <ul class="mt-1 space-y-1 text-sm">
        <li v-for="l in s.lenses" :key="l.name" class="flex justify-between gap-2"><NuxtLinkLocale :to="{ path: '/gallery', query: l.slug ? { gear: l.slug } : { lens: l.name } }" class="truncate hover:text-forest-600">{{ l.name }}</NuxtLinkLocale><span class="text-xs text-muted">{{ l.count }}</span></li>
      </ul>
    </section>

    <section class="rounded-xl border border-line bg-white p-5 md:col-span-2">
      <h3 class="text-sm font-semibold">{{ t('style.hours') }}</h3>
      <p class="mb-3 text-xs text-muted">{{ t('explore.scout.whenHoursHint') }}</p>
      <HourBars :values="s.solarHours" :height="80" />
    </section>
    <section class="rounded-xl border border-line bg-white p-5">
      <h3 class="text-sm font-semibold">{{ t('style.months') }}</h3>
      <MonthBars :values="s.months" :height="80" class="mt-4" />
    </section>
  </div>
</template>
