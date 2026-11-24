<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeftIcon, ChevronRightIcon, SunIcon } from '@heroicons/vue/24/outline'
import SunCalc from 'suncalc'
import { dayLight, hm, localDateIn, moonInfo, phaseOfAltitude, sunAltitude, zonedToUtc, zoneAt, type LightPhase } from '~/utils/light'
import MoonGlyph from './MoonGlyph.vue'
import { fmtMonthDay, fmtWeekday, zonedParts } from '~/utils/datetime'

/**
 * Light planner for one place and day: a 24-hour band of night / blue / golden / day
 * light, the four photographer windows, sun facts and the moon. Times are shown in the
 * location's (approximate) local time, not the viewer's.
 */
const props = withDefaults(defineProps<{ lat: number; lng: number; compact?: boolean; fixedDate?: boolean }>(), { compact: false, fixedDate: false })
/** Location-local date, YYYY-MM-DD. */
const date = defineModel<string>('date', { default: '' })
const { t, locale } = useI18n()

const tz = computed(() => zoneAt(props.lat, props.lng).timeZone)
const todayLocal = () => localDateIn(new Date(), tz.value)
const day = computed(() => date.value || todayLocal())
/** UTC instants of local midnight and noon for the selected day (DST-aware). */
const start = computed(() => zonedToUtc(day.value, '00:00', tz.value).getTime())
const noon = computed(() => zonedToUtc(day.value, '12:00', tz.value))
const zone = computed(() => zoneAt(props.lat, props.lng, noon.value))

const shift = (days: number) => {
  const d = new Date(Date.parse(`${day.value}T00:00:00Z`) + days * 86400_000)
  date.value = d.toISOString().slice(0, 10)
}

const light = computed(() => dayLight(noon.value, props.lat, props.lng))
const moon = computed(() => moonInfo(noon.value, props.lat, props.lng))
const waxing = computed(() => SunCalc.getMoonIllumination(noon.value).phase < 0.5)
const time = (d: Date | null | undefined) => hm(d, locale.value, zone.value.timeZone)

const COLORS: Record<LightPhase, string> = { night: '#1f2d3d', blue: '#3d5a80', golden: '#e0a458', day: '#f3ead2' }
/** Contiguous light phases across the day (10-minute resolution), as % of the bar. */
const segments = computed(() => {
  const out: { phase: LightPhase; from: number; to: number }[] = []
  const step = 10
  for (let m = 0; m <= 24 * 60; m += step) {
    const phase = phaseOfAltitude(sunAltitude(new Date(start.value + m * 60_000), props.lat, props.lng))
    const pct = (m / (24 * 60)) * 100
    const last = out[out.length - 1]
    if (last && last.phase === phase) last.to = pct
    else out.push({ phase, from: last ? last.to : 0, to: pct })
  }
  return out
})
const pctOf = (d: Date | null) => (d ? ((d.getTime() - start.value) / 86400_000) * 100 : null)
const nowPct = computed(() => {
  const p = pctOf(new Date())
  return p !== null && p >= 0 && p <= 100 ? p : null
})

const windows = computed(() => [
  { key: 'morningBlue', phase: 'blue' as const, w: light.value.morningBlue },
  { key: 'morningGolden', phase: 'golden' as const, w: light.value.morningGolden },
  { key: 'eveningGolden', phase: 'golden' as const, w: light.value.eveningGolden },
  { key: 'eveningBlue', phase: 'blue' as const, w: light.value.eveningBlue }
])
const dateLabel = computed(() =>
  `${fmtMonthDay(new Date(`${day.value}T00:00:00Z`), locale.value, 'UTC')} ${fmtWeekday(zonedParts(`${day.value}T00:00:00Z`, 'UTC').weekday, locale.value)}`
)
</script>

<template>
  <section class="space-y-4">
    <div class="flex items-center justify-between gap-2">
      <h3 class="flex items-center gap-2 text-sm font-semibold"><SunIcon class="size-4 text-ochre-500" />{{ t('light.title') }}</h3>
      <div v-if="!fixedDate" class="flex items-center gap-1 text-sm">
        <button type="button" class="rounded-full p-1 hover:bg-paper-2" :aria-label="t('light.prevDay')" @click="shift(-1)"><ChevronLeftIcon class="size-4" /></button>
        <span class="min-w-24 text-center font-medium tabular-nums">{{ dateLabel }}</span>
        <button type="button" class="rounded-full p-1 hover:bg-paper-2" :aria-label="t('light.nextDay')" @click="shift(1)"><ChevronRightIcon class="size-4" /></button>
        <button v-if="date && date !== todayLocal()" type="button" class="ml-1 text-xs text-forest-600 hover:underline" @click="date = ''">{{ t('light.today') }}</button>
      </div>
      <span v-else class="text-sm font-medium">{{ dateLabel }}</span>
    </div>

    <!-- Day band -->
    <div>
      <div class="relative h-3 overflow-hidden rounded-full ring-1 ring-black/5">
        <div v-for="(s, i) in segments" :key="i" class="absolute inset-y-0" :style="{ left: `${s.from}%`, width: `${Math.max(0.2, s.to - s.from)}%`, backgroundColor: COLORS[s.phase] }" />
        <div v-if="nowPct !== null" class="absolute inset-y-0 w-0.5 bg-rust-500" :style="{ left: `${nowPct}%` }" :title="t('light.now')" />
      </div>
      <div class="mt-1 flex justify-between font-mono text-[10px] text-muted"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>

    <p v-if="light.kind !== 'normal'" class="rounded-lg bg-paper-2 px-3 py-2 text-sm">{{ t(`light.${light.kind}`) }}</p>
    <dl v-else class="grid grid-cols-2 gap-2 text-sm" :class="compact ? '' : 'sm:grid-cols-4'">
      <div v-for="w in windows" :key="w.key" class="rounded-lg border border-line/80 bg-white px-3 py-2">
        <dt class="flex items-center gap-1.5 text-[11px] text-muted"><span class="size-2 rounded-full" :style="{ backgroundColor: COLORS[w.phase] }" />{{ t(`light.${w.key}`) }}</dt>
        <dd class="mt-0.5 font-semibold tabular-nums">{{ w.w ? `${time(w.w.start)}–${time(w.w.end)}` : '—' }}</dd>
      </div>
    </dl>

    <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-soft">
      <span>{{ t('light.sunrise') }} <b class="tabular-nums text-ink">{{ time(light.sunrise) }}</b></span>
      <span>{{ t('light.sunset') }} <b class="tabular-nums text-ink">{{ time(light.sunset) }}</b></span>
      <span v-if="light.dayLength">{{ t('light.dayLength', { h: light.dayLength.toFixed(1) }) }}</span>
      <span class="flex items-center gap-1.5">
        <MoonGlyph :illumination="moon.illumination" :waxing="waxing" :size="18" />
        {{ t(`light.moon.${moon.phase}`) }} · {{ Math.round(moon.illumination * 100) }}%
      </span>
    </div>
    <p class="text-[11px] text-muted">{{ t('light.zoneNote', { zone: zone.label }) }}</p>
  </section>
</template>
