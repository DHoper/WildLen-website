<script setup lang="ts">
import { computed } from 'vue'
import { dayLight, lightPhase, sunAltitude, sunAzimuth, zoneAt } from '~/utils/light'
import { fmtTime } from '~/utils/datetime'

/** "What was the light like?" for a photo: phase, sun height and direction at capture. */
const props = defineProps<{ takenAt: string; lat: number; lng: number }>()
const { t } = useI18n()

const at = computed(() => new Date(props.takenAt))
const phase = computed(() => lightPhase(at.value, props.lat, props.lng))
const altitude = computed(() => sunAltitude(at.value, props.lat, props.lng))
const azimuth = computed(() => sunAzimuth(at.value, props.lat, props.lng))
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const
const direction = computed(() => DIRS[Math.round(azimuth.value / 45) % 8]!)

/** Minutes to/from sunrise or sunset, whichever is closer (only near the edges of the day). */
const relative = computed(() => {
  const d = dayLight(at.value, props.lat, props.lng)
  const marks = [
    { key: 'sunrise', at: d.sunrise },
    { key: 'sunset', at: d.sunset }
  ].filter((m) => m.at)
  let best: { key: string; mins: number } | null = null
  for (const m of marks) {
    const mins = Math.round((at.value.getTime() - m.at!.getTime()) / 60_000)
    if (Math.abs(mins) <= 120 && (!best || Math.abs(mins) < Math.abs(best.mins))) best = { key: m.key, mins }
  }
  return best
})

const STYLE = {
  golden: 'bg-[#e0a458]/20 text-[#8a5a14] ring-[#e0a458]/50',
  blue: 'bg-[#3d5a80]/15 text-[#2c4560] ring-[#3d5a80]/40',
  night: 'bg-[#1f2d3d]/10 text-[#1f2d3d] ring-[#1f2d3d]/30',
  day: 'bg-paper-2 text-ink-soft ring-line'
}
const localTime = computed(() =>
  fmtTime(at.value, zoneAt(props.lat, props.lng, at.value).timeZone)
)
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center gap-2">
      <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1" :class="STYLE[phase]">
        <span class="size-2 rounded-full bg-current" />{{ t(`light.phase.${phase}`) }}
      </span>
      <span class="text-xs text-muted">{{ t('light.localTime', { time: localTime }) }}</span>
    </div>
    <dl class="grid grid-cols-3 gap-2 text-center">
      <div class="rounded-lg bg-paper-2/60 py-2">
        <dt class="text-[10px] text-muted">{{ t('light.altitude') }}</dt>
        <dd class="font-mono text-sm font-semibold">{{ altitude.toFixed(0) }}°</dd>
      </div>
      <div class="rounded-lg bg-paper-2/60 py-2">
        <dt class="text-[10px] text-muted">{{ t('light.direction') }}</dt>
        <dd class="flex items-center justify-center gap-1 font-mono text-sm font-semibold">
          <svg viewBox="0 0 16 16" class="size-3.5" :style="{ transform: `rotate(${azimuth}deg)` }" aria-hidden="true"><path d="M8 1 L11 9 L8 7.5 L5 9 Z" fill="currentColor" /></svg>
          {{ t(`light.dir.${direction}`) }}
        </dd>
      </div>
      <div class="rounded-lg bg-paper-2/60 py-2">
        <dt class="text-[10px] text-muted">{{ t('light.relLabel') }}</dt>
        <dd class="text-sm font-semibold">{{ relative ? t('light.relative', { event: t(`light.rel.${relative.key}`), dir: t(relative.mins < 0 ? 'light.dirBefore' : 'light.dirAfter'), m: Math.abs(relative.mins) }) : t('light.dayTime') }}</dd>
      </div>
    </dl>
  </div>
</template>
