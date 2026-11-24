<script setup lang="ts">
import { computed } from 'vue'
import { ClockIcon, MapPinIcon } from '@heroicons/vue/24/outline'
import type { TripSummary } from '~/api'
import { zoneAt } from '~/utils/light'
import { fmtMonthShort, fmtTime, fmtWeekday, zonedParts } from '~/utils/datetime'
import { sized } from '~/utils/image'
import { DIFFICULTY_STYLE, daysUntil } from '~/utils/trip'
import UserAvatar from '~/components/ui/UserAvatar.vue'

/**
 * Field trip card: cover with a date stamp and countdown, then title, time, meeting point,
 * target species and a footer with the organizer and remaining spots.
 * `horizontal` lays it out as a row from `sm` up; `compact` is the small row used in side panels.
 */
const props = withDefaults(defineProps<{ trip: TripSummary; horizontal?: boolean; active?: boolean; compact?: boolean }>(), {
  horizontal: false,
  active: false,
  compact: false
})
const { t, locale } = useI18n()
const { speciesName } = useFormat()
const now = useState('render-now', () => Date.now())

const zone = computed(() => zoneAt(props.trip.latitude, props.trip.longitude, new Date(props.trip.startsAt)))
const start = computed(() => zonedParts(props.trip.startsAt, zone.value.timeZone))
const month = computed(() => fmtMonthShort(start.value.month, locale.value))
const weekday = computed(() => fmtWeekday(start.value.weekday, locale.value))
const hours = computed(() => `${fmtTime(props.trip.startsAt, zone.value.timeZone)}–${fmtTime(props.trip.endsAt, zone.value.timeZone)}`)
const spotsLeft = computed(() => Math.max(0, props.trip.capacity - props.trip.goingCount))
const fill = computed(() => Math.min(100, (props.trip.goingCount / Math.max(1, props.trip.capacity)) * 100))
const live = computed(() => !props.trip.past && !props.trip.cancelled)

const countdown = computed(() => {
  if (!live.value) return null
  const d = daysUntil(props.trip.startsAt, now.value, zone.value.timeZone)
  if (d < 0 || d > 30) return null
  return { soon: d <= 1, text: d === 0 ? t('trip.countdown.today') : d === 1 ? t('trip.countdown.tomorrow') : t('trip.countdown.days', { n: d }) }
})
const extraSpecies = computed(() => Math.max(0, props.trip.targetSpecies.length - 3))
</script>

<template>
  <NuxtLinkLocale
    :to="`/trips/${trip.id}`"
    class="group flex overflow-hidden rounded-[var(--radius-card)] border bg-white transition duration-200 hover:-translate-y-0.5 hover:border-forest-300 hover:shadow-[var(--shadow-lift)]"
    :class="[
      compact ? 'flex-row' : horizontal ? 'flex-col sm:flex-row' : 'flex-col',
      active ? 'border-forest-500 shadow-[var(--shadow-card)] ring-2 ring-forest-500/25' : 'border-line/80'
    ]"
  >
    <!-- Cover -->
    <div
      class="relative shrink-0 overflow-hidden bg-forest-900"
      :class="compact ? 'w-24 sm:w-28' : horizontal ? 'aspect-[16/9] sm:aspect-auto sm:w-56 lg:w-60' : 'aspect-[3/2]'"
    >
      <img
        v-if="trip.coverUrl"
        :src="sized(trip.coverUrl, 600)"
        alt=""
        class="size-full object-cover transition duration-700 group-hover:scale-[1.04]"
        :class="{ 'grayscale': trip.cancelled }"
        loading="lazy"
      />
      <div v-else class="relative size-full bg-forest-900" aria-hidden="true">
        <!-- Contour-line pattern for trips without photos yet -->
        <svg class="absolute inset-0 size-full text-forest-600" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="0.8">
          <path d="M-10 90 C30 70 60 100 100 80 S170 60 210 75" /><path d="M-10 75 C35 55 65 85 105 65 S165 45 210 58" />
          <path d="M-10 60 C40 40 70 70 110 50 S160 30 210 42" /><path d="M-10 45 C45 25 75 55 115 35 S155 15 210 26" />
          <ellipse cx="118" cy="40" rx="22" ry="9" /><ellipse cx="118" cy="40" rx="10" ry="4" />
        </svg>
        <MapPinIcon class="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-ochre-300" />
      </div>
      <div class="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent" />

      <!-- Date stamp -->
      <div
        class="absolute top-2.5 left-2.5 overflow-hidden rounded-lg bg-white/95 text-center shadow-md ring-1 ring-black/5 backdrop-blur"
        :class="compact ? 'w-10' : 'w-[3.25rem]'"
      >
        <p class="bg-forest-800 py-0.5 text-[10px] font-semibold tracking-wider text-paper uppercase">{{ month }}</p>
        <p class="font-serif leading-none font-black text-ink" :class="compact ? 'pt-1 text-lg' : 'pt-1.5 text-[1.375rem]'">{{ start.day }}</p>
        <p class="pt-0.5 pb-1 text-[10px] text-muted">{{ weekday }}</p>
      </div>

      <span
        v-if="countdown && !compact"
        class="absolute top-2.5 right-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur"
        :class="countdown.soon ? 'bg-ochre-500 text-white' : 'bg-black/50 text-white'"
        >{{ countdown.text }}</span
      >
      <div v-if="trip.cancelled" class="absolute inset-0 grid place-items-center bg-black/40">
        <span class="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-rust-600">{{ t('trip.cancelled') }}</span>
      </div>
    </div>

    <!-- Body -->
    <div class="flex min-w-0 flex-1 flex-col" :class="compact ? 'p-3' : 'p-4 sm:p-5'">
      <div class="flex flex-wrap items-center gap-1.5 text-[11px] leading-none">
        <span class="inline-flex items-center gap-1.5 rounded-full px-2 py-1 font-semibold" :class="DIFFICULTY_STYLE[trip.difficulty].pill">
          <span class="size-1.5 rounded-full" :class="DIFFICULTY_STYLE[trip.difficulty].dot" />{{ t(`trip.difficulty.${trip.difficulty}`) }}
        </span>
        <span v-if="trip.myStatus" class="rounded-full bg-forest-800 px-2 py-1 font-semibold text-paper">{{ t(`trip.status.${trip.myStatus}`) }}</span>
        <span v-if="trip.past" class="rounded-full bg-paper-2 px-2 py-1 font-medium text-muted">{{ t('trip.past') }}</span>
      </div>

      <h3
        class="mt-2.5 line-clamp-2 font-sans leading-snug font-semibold tracking-normal text-ink transition-colors group-hover:text-forest-700"
        :class="[compact ? 'text-sm' : 'text-base sm:text-[1.0625rem]', { 'text-muted line-through decoration-1': trip.cancelled }]"
      >
        {{ trip.title }}
      </h3>

      <div class="mt-2 space-y-1 text-[13px] text-ink-soft" :class="{ 'text-xs': compact }">
        <p class="flex items-center gap-1.5">
          <ClockIcon class="size-4 shrink-0 text-forest-500" />
          <span class="truncate">{{ weekday }} {{ hours }} <span class="text-muted">· {{ zone.label }}</span></span>
        </p>
        <p class="flex items-center gap-1.5">
          <MapPinIcon class="size-4 shrink-0 text-forest-500" /><span class="truncate">{{ trip.meetingPoint }}</span>
        </p>
      </div>

      <div v-if="trip.targetSpecies.length && !compact" class="mt-3 flex flex-wrap gap-1.5">
        <span v-for="s in trip.targetSpecies.slice(0, 3)" :key="s.id" class="rounded-md border border-line/80 bg-paper/60 px-2 py-0.5 text-xs text-ink-soft">{{ speciesName(s) }}</span>
        <span v-if="extraSpecies" class="rounded-md px-1.5 py-0.5 text-xs text-muted">+{{ extraSpecies }}</span>
      </div>

      <!-- Footer: organizer + capacity -->
      <div class="mt-auto pt-4" :class="{ 'pt-2.5': compact }">
        <div class="flex items-center justify-between gap-3" :class="{ 'border-t border-line/70 pt-3': !compact }">
          <span v-if="!compact" class="flex min-w-0 items-center gap-2 text-xs text-muted">
            <UserAvatar :index="trip.organizer.avatarIndex" :src="trip.organizer.avatarUrl" :name="trip.organizer.username" :size="22" />
            <span class="truncate"><span class="font-medium text-ink-soft">{{ trip.organizer.username }}</span></span>
          </span>
          <span v-if="trip.past" class="shrink-0 text-xs text-muted">{{ t('trip.wentCount', { n: trip.goingCount }) }}</span>
          <span v-else-if="!trip.cancelled" class="flex shrink-0 items-center gap-2 text-xs" :class="{ 'w-full justify-between': compact }">
            <span :class="spotsLeft ? 'text-ink-soft' : 'font-semibold text-rust-600'">
              <template v-if="spotsLeft"><span class="font-semibold text-ink tabular-nums">{{ trip.goingCount }}</span><span class="text-muted tabular-nums">/{{ trip.capacity }}</span> · {{ t('trip.spotsShort', { n: spotsLeft }) }}</template>
              <template v-else>{{ t('trip.full', { n: trip.waitlistCount }) }}</template>
            </span>
            <span class="h-1.5 w-14 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
              <span class="block h-full rounded-full" :class="spotsLeft ? 'bg-forest-500' : 'bg-rust-500'" :style="{ width: `${fill}%` }" />
            </span>
          </span>
        </div>
      </div>
    </div>
  </NuxtLinkLocale>
</template>
