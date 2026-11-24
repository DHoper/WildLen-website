<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'
import { dayLight, hm, localDateIn, phaseOfAltitude, sunAltitude, zonedToUtc, type LightPhase } from '~/utils/light'
import { fmtMonthDay, fmtWeekday, zonedParts } from '~/utils/datetime'

/**
 * Shooting window: when animals at this place are recorded (local hour histogram, all
 * species or one) against the light on a chosen day. Hours that fall in golden or blue
 * light are highlighted, and each light window gets the share of records inside it.
 */
const props = defineProps<{
  lat: number
  lng: number
  timeZone: string
  hours: number[]
  species: { id: number; name: string; hours: number[] }[]
}>()
/** Place-local date, YYYY-MM-DD ('' = today). Shared with the sun-bearing map. */
const date = defineModel<string>('date', { default: '' })
const { t, locale } = useI18n()

const selected = ref(0)
const values = computed(() => (selected.value ? (props.species.find((s) => s.id === selected.value)?.hours ?? props.hours) : props.hours))
const total = computed(() => values.value.reduce((a, b) => a + b, 0))
const max = computed(() => Math.max(1, ...values.value))

const todayLocal = () => localDateIn(new Date(), props.timeZone)
const day = computed(() => date.value || todayLocal())
const start = computed(() => zonedToUtc(day.value, '00:00', props.timeZone).getTime())
const noon = computed(() => zonedToUtc(day.value, '12:00', props.timeZone))
const shift = (n: number) => {
  date.value = new Date(Date.parse(`${day.value}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10)
}
const dateLabel = computed(() => `${fmtMonthDay(new Date(`${day.value}T00:00:00Z`), locale.value, 'UTC')} ${fmtWeekday(zonedParts(`${day.value}T00:00:00Z`, 'UTC').weekday, locale.value)}`)

const COLORS: Record<LightPhase, string> = { night: '#1f2d3d', blue: '#3d5a80', golden: '#e0a458', day: '#f3ead2' }
const BAR: Record<LightPhase, string> = { night: 'bg-ink/25', blue: 'bg-[#3d5a80]', golden: 'bg-ochre-500', day: 'bg-forest-500/45' }
const at = (minute: number) => new Date(start.value + minute * 60_000)
/** Light in the middle of each local hour. */
const hourPhase = computed(() => Array.from({ length: 24 }, (_, h) => phaseOfAltitude(sunAltitude(at(h * 60 + 30), props.lat, props.lng))))
const segments = computed(() => {
  const out: { phase: LightPhase; from: number; to: number }[] = []
  for (let m = 0; m <= 1440; m += 10) {
    const phase = phaseOfAltitude(sunAltitude(at(m), props.lat, props.lng))
    const pct = (m / 1440) * 100
    const last = out[out.length - 1]
    if (last && last.phase === phase) last.to = pct
    else out.push({ phase, from: last ? last.to : 0, to: pct })
  }
  return out
})

const light = computed(() => dayLight(noon.value, props.lat, props.lng))
const time = (d: Date | null | undefined) => hm(d, locale.value, props.timeZone)
/** Share of records inside a window (hour bins weighted by their overlap with it). */
const share = (w: { start: Date; end: Date } | null) => {
  if (!w || !total.value) return 0
  const a = (w.start.getTime() - start.value) / 60_000
  const b = (w.end.getTime() - start.value) / 60_000
  let n = 0
  values.value.forEach((v, h) => {
    const overlap = Math.max(0, Math.min(b, (h + 1) * 60) - Math.max(a, h * 60))
    n += (v * overlap) / 60
  })
  return Math.round((n / total.value) * 100)
}
const windows = computed(() =>
  (
    [
      ['morningBlue', 'blue', light.value.morningBlue],
      ['morningGolden', 'golden', light.value.morningGolden],
      ['eveningGolden', 'golden', light.value.eveningGolden],
      ['eveningBlue', 'blue', light.value.eveningBlue]
    ] as const
  ).map(([key, phase, w]) => ({ key, phase, w, share: share(w) }))
)
const best = computed(() => windows.value.reduce((a, b) => (b.share > a.share ? b : a), windows.value[0]!))
const goodLight = computed(() => values.value.reduce((n, v, h) => (hourPhase.value[h] === 'golden' || hourPhase.value[h] === 'blue' ? n + v : n), 0))
</script>

<template>
  <section class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <select v-model.number="selected" class="input h-9 w-auto py-0 pr-8 text-sm" :aria-label="t('place.window.speciesLabel')">
        <option :value="0">{{ t('place.window.allSpecies') }}</option>
        <option v-for="s in species" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select>
      <div class="flex items-center gap-1 text-sm">
        <button type="button" class="rounded-full p-1 hover:bg-paper-2" :aria-label="t('light.prevDay')" @click="shift(-1)"><ChevronLeftIcon class="size-4" /></button>
        <span class="min-w-28 text-center font-medium tabular-nums">{{ dateLabel }}</span>
        <button type="button" class="rounded-full p-1 hover:bg-paper-2" :aria-label="t('light.nextDay')" @click="shift(1)"><ChevronRightIcon class="size-4" /></button>
        <button v-if="date && date !== todayLocal()" type="button" class="ml-1 text-xs text-forest-600 hover:underline" @click="date = ''">{{ t('light.today') }}</button>
      </div>
    </div>

    <figure>
      <div class="flex h-28 items-end gap-px" role="img" :aria-label="t('place.window.chartLabel')">
        <div v-for="(v, h) in values" :key="h" class="flex h-full flex-1 items-end" :title="`${String(h).padStart(2, '0')}:00 · ${t(`light.phase.${hourPhase[h]}`)} · ${v}`">
          <div class="w-full rounded-t-sm" :class="BAR[hourPhase[h]!]" :style="{ height: v ? `${Math.max(6, (v / max) * 100)}%` : '0' }" />
        </div>
      </div>
      <div class="relative mt-1 h-2.5 overflow-hidden rounded-full ring-1 ring-black/5">
        <div v-for="(s, i) in segments" :key="i" class="absolute inset-y-0" :style="{ left: `${s.from}%`, width: `${Math.max(0.2, s.to - s.from)}%`, backgroundColor: COLORS[s.phase] }" />
      </div>
      <div class="mt-1 flex justify-between font-mono text-[10px] text-muted"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </figure>

    <p v-if="light.kind !== 'normal'" class="rounded-lg bg-paper-2 px-3 py-2 text-sm">{{ t(`light.${light.kind}`) }}</p>
    <dl v-else class="grid grid-cols-2 gap-2 text-sm lg:grid-cols-4">
      <div v-for="w in windows" :key="w.key" class="rounded-lg border bg-white px-3 py-2" :class="w.key === best.key && w.share ? 'border-ochre-400 ring-1 ring-ochre-300' : 'border-line/80'">
        <dt class="flex items-center gap-1.5 text-[11px] text-muted"><span class="size-2 rounded-full" :style="{ backgroundColor: COLORS[w.phase] }" />{{ t(`light.${w.key}`) }}</dt>
        <dd class="mt-0.5 font-semibold tabular-nums">{{ w.w ? `${time(w.w.start)}–${time(w.w.end)}` : '—' }}</dd>
        <dd class="text-xs text-ink-soft">{{ t('place.window.share', { n: w.share }) }}</dd>
      </div>
    </dl>
    <p class="text-xs text-ink-soft">{{ t('place.window.summary', { n: total, good: total ? Math.round((goodLight / total) * 100) : 0 }) }}</p>
    <p class="text-[11px] text-muted">{{ t('place.window.note', { zone: timeZone }) }}</p>
  </section>
</template>
