<script setup lang="ts">
import { computed } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowTopRightOnSquareIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
  SignalIcon,
  UserGroupIcon,
  WrenchScrewdriverIcon
} from '@heroicons/vue/24/outline'
import { CheckIcon } from '@heroicons/vue/20/solid'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import OutingCard from '~/components/outing/OutingCard.vue'
import StaticPinMap from '~/components/map/StaticPinMap.vue'
import LightPlanner from '~/components/light/LightPlanner.vue'
import Translatable from '~/components/content/Translatable.vue'
import { localDateIn, zoneAt } from '~/utils/light'
import { fmtLongDate, fmtTime } from '~/utils/datetime'
import { sized } from '~/utils/image'
import { DIFFICULTY_STYLE, daysUntil, gearItems } from '~/utils/trip'

const id = useRouteId()
const { t, locale } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const requireAuth = useRequireAuth()
const { speciesName } = useFormat()
const { tripApi } = useApi()
const now = useState('render-now', () => Date.now())

const query = useQuery({ queryKey: computed(() => ['trip', id.value]), queryFn: () => tripApi.get(id.value) })
useServerPrefetch(query)
const trip = computed(() => query.data.value)
const notFound = computed(() => query.error.value instanceof ApiError && query.error.value.status === 404)

const zone = computed(() => (trip.value ? zoneAt(trip.value.latitude, trip.value.longitude, new Date(trip.value.startsAt)) : null))
const dateText = computed(() => (trip.value && zone.value ? fmtLongDate(trip.value.startsAt, locale.value, zone.value.timeZone) : ''))
const timeText = computed(() => (trip.value && zone.value ? `${fmtTime(trip.value.startsAt, zone.value.timeZone)}–${fmtTime(trip.value.endsAt, zone.value.timeZone)}` : ''))
/** Location-local date of the trip, for the light planner. */
const localDate = computed(() => (trip.value && zone.value ? localDateIn(new Date(trip.value.startsAt), zone.value.timeZone) : ''))

const isOrganizer = computed(() => !!trip.value && auth.user?.id === trip.value.organizer.id)
const spotsLeft = computed(() => (trip.value ? Math.max(0, trip.value.capacity - trip.value.goingCount) : 0))
const fill = computed(() => (trip.value ? Math.min(100, (trip.value.goingCount / Math.max(1, trip.value.capacity)) * 100) : 0))
const open = computed(() => !!trip.value && !trip.value.past && !trip.value.cancelled)
const directions = computed(() => (trip.value ? `https://www.google.com/maps/dir/?api=1&destination=${trip.value.latitude},${trip.value.longitude}` : '#'))
const gear = computed(() => gearItems(trip.value?.gear ?? ''))
const countdown = computed(() => {
  if (!trip.value || !zone.value || !open.value) return null
  const d = daysUntil(trip.value.startsAt, now.value, zone.value.timeZone)
  if (d < 0 || d > 30) return null
  return { soon: d <= 1, text: d === 0 ? t('trip.countdown.today') : d === 1 ? t('trip.countdown.tomorrow') : t('trip.countdown.days', { n: d }) }
})
const spotsText = computed(() => {
  if (!trip.value) return ''
  if (trip.value.past) return t('trip.wentCount', { n: trip.value.goingCount })
  return spotsLeft.value ? t('trip.spotsLeft', { n: spotsLeft.value, total: trip.value.capacity }) : t('trip.full', { n: trip.value.waitlistCount })
})

const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['trip', id.value] }), qc.invalidateQueries({ queryKey: ['trips'] })])
const join = async () => {
  if (!requireAuth(t('trip.signInToJoin'))) return
  try {
    const { status } = await tripApi.join(id.value)
    ui.toast(status === 'GOING' ? t('trip.joined') : t('trip.waitlisted'))
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}
const leave = async () => {
  const ok = await ui.confirm({ title: t('trip.leaveTitle'), message: t('trip.leaveMessage'), confirmText: t('trip.leave') })
  if (!ok) return
  try {
    await tripApi.leave(id.value)
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}
const cancel = async () => {
  const ok = await ui.confirm({ title: t('trip.cancelTitle'), message: t('trip.cancelMessage'), confirmText: t('trip.cancel'), danger: true })
  if (!ok) return
  try {
    await tripApi.cancel(id.value)
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}
const addToCalendar = () => {
  if (!trip.value) return
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s: string) => s.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n')
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WildLens//Trips//EN', 'BEGIN:VEVENT',
    `UID:trip-${trip.value.id}@wildlens`, `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(trip.value.startsAt)}`, `DTEND:${stamp(trip.value.endsAt)}`,
    `SUMMARY:${esc(trip.value.title)}`, `LOCATION:${esc(trip.value.meetingPoint)}`,
    `GEO:${trip.value.latitude};${trip.value.longitude}`, `URL:${window.location.href}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = `wildlens-trip-${trip.value.id}.ics`
  a.click()
  URL.revokeObjectURL(a.href)
}

usePageSeo(() => ({ title: trip.value?.title, description: trip.value?.description.slice(0, 150), image: trip.value?.coverUrl ? sized(trip.value.coverUrl, 1200) : null }))
</script>

<template>
  <div>
    <StateBlock v-if="notFound" class="pt-24" :title="t('trip.notFound')">
      <NuxtLinkLocale to="/trips" class="btn btn-primary">{{ t('trip.title') }}</NuxtLinkLocale>
    </StateBlock>
    <div v-else-if="!trip" class="container-page space-y-6 py-8" aria-hidden="true">
      <div class="h-4 w-24 animate-pulse rounded bg-paper-2" />
      <div class="aspect-[4/3] animate-pulse rounded-[var(--radius-card)] bg-paper-2 sm:aspect-[21/8]" />
      <div class="h-20 animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
    </div>

    <div v-else class="container-page pt-6 pb-28 sm:pt-8 lg:pb-16">
      <NuxtLinkLocale to="/trips" class="inline-flex items-center gap-1.5 rounded-full py-1 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeftIcon class="size-4" />{{ t('trip.title') }}
      </NuxtLinkLocale>

      <!-- Hero -->
      <header class="relative mt-4 overflow-hidden rounded-[var(--radius-card)] bg-forest-900 shadow-[var(--shadow-card)]">
        <img
          v-if="trip.coverUrl"
          :src="sized(trip.coverUrl, 1600)"
          alt=""
          class="aspect-[4/3] w-full object-cover sm:aspect-[21/8]"
          :class="{ grayscale: trip.cancelled }"
        />
        <div v-else class="relative aspect-[4/3] w-full sm:aspect-[21/8]" aria-hidden="true">
          <svg class="absolute inset-0 size-full text-forest-700" viewBox="0 0 200 80" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="0.5">
            <path d="M-10 70 C30 50 60 80 100 60 S170 40 210 55" /><path d="M-10 58 C35 38 65 68 105 48 S165 28 210 40" />
            <path d="M-10 46 C40 26 70 56 110 36 S160 16 210 28" /><path d="M-10 34 C45 14 75 44 115 24 S155 4 210 16" />
            <ellipse cx="140" cy="26" rx="20" ry="8" /><ellipse cx="140" cy="26" rx="9" ry="3.5" />
          </svg>
        </div>
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div class="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1" :class="DIFFICULTY_STYLE[trip.difficulty].pill">
              <span class="size-1.5 rounded-full" :class="DIFFICULTY_STYLE[trip.difficulty].dot" />{{ t(`trip.difficulty.${trip.difficulty}`) }}
            </span>
            <span v-if="trip.cancelled" class="rounded-full bg-rust-500 px-2.5 py-1 text-white">{{ t('trip.cancelled') }}</span>
            <span v-else-if="trip.past" class="rounded-full bg-white/20 px-2.5 py-1 text-white backdrop-blur">{{ t('trip.past') }}</span>
            <span v-if="countdown" class="rounded-full px-2.5 py-1" :class="countdown.soon ? 'bg-ochre-500 text-white' : 'bg-white/20 text-white backdrop-blur'">{{ countdown.text }}</span>
          </div>
          <h1 class="mt-3 max-w-3xl text-2xl leading-tight font-black text-balance text-white drop-shadow-sm sm:text-4xl lg:text-[2.75rem]">{{ trip.title }}</h1>
          <p class="mt-3 flex items-center gap-2 text-sm text-white/85">
            <UserAvatar :index="trip.organizer.avatarIndex" :src="trip.organizer.avatarUrl" :name="trip.organizer.username" :size="26" class="ring-2 ring-white/70" />
            <span>{{ t('trip.organizedBy') }} <NuxtLinkLocale :to="`/users/${trip.organizer.id}`" class="font-semibold text-white hover:underline">{{ trip.organizer.username }}</NuxtLinkLocale></span>
          </p>
        </div>
      </header>

      <!-- Key facts -->
      <dl class="mt-4 grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-white lg:grid-cols-4">
        <div class="flex gap-3 border-b border-line/70 p-4 sm:p-5 lg:border-r lg:border-b-0">
          <CalendarDaysIcon class="mt-0.5 size-5 shrink-0 text-forest-500" />
          <div class="min-w-0"><dt class="text-xs text-muted">{{ t('trip.facts.date') }}</dt><dd class="mt-0.5 text-sm font-semibold sm:text-[15px]">{{ dateText }}</dd></div>
        </div>
        <div class="flex gap-3 border-b border-l border-line/70 p-4 sm:p-5 lg:border-b-0 lg:border-l-0 lg:border-r">
          <ClockIcon class="mt-0.5 size-5 shrink-0 text-forest-500" />
          <div class="min-w-0"><dt class="text-xs text-muted">{{ t('trip.facts.time') }}</dt><dd class="mt-0.5 text-sm font-semibold tabular-nums sm:text-[15px]">{{ timeText }}</dd><dd class="text-xs text-muted">{{ t('trip.localTime', { zone: zone?.label }) }}</dd></div>
        </div>
        <div class="flex gap-3 p-4 sm:p-5 lg:border-r lg:border-line/70">
          <SignalIcon class="mt-0.5 size-5 shrink-0 text-forest-500" />
          <div class="min-w-0"><dt class="text-xs text-muted">{{ t('trip.facts.difficulty') }}</dt><dd class="mt-0.5 text-sm font-semibold sm:text-[15px]">{{ t(`trip.difficulty.${trip.difficulty}`) }}</dd><dd class="text-xs text-muted">{{ t(`trip.difficultyHint.${trip.difficulty}`) }}</dd></div>
        </div>
        <div class="flex gap-3 border-l border-line/70 p-4 sm:p-5 lg:border-l-0">
          <UserGroupIcon class="mt-0.5 size-5 shrink-0 text-forest-500" />
          <div class="min-w-0"><dt class="text-xs text-muted">{{ t('trip.facts.spots') }}</dt><dd class="mt-0.5 text-sm font-semibold sm:text-[15px]" :class="{ 'text-rust-600': open && !spotsLeft }">{{ spotsText }}</dd></div>
        </div>
      </dl>

      <div class="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px] xl:gap-14">
        <div class="min-w-0 space-y-12">
          <section>
            <h2 class="text-xl font-bold sm:text-2xl">{{ t('trip.about') }}</h2>
            <Translatable v-slot="{ out }" :texts="[trip.description]" class="mt-4">
              <p class="text-[1.0625rem] leading-[1.85] whitespace-pre-line text-ink-soft">{{ out[0] }}</p>
            </Translatable>
          </section>

          <!-- Light forecast for the trip day -->
          <section>
            <h2 class="text-xl font-bold sm:text-2xl">{{ t('trip.light') }}</h2>
            <div class="mt-4 rounded-[var(--radius-card)] border border-line/80 bg-white p-5 sm:p-6">
              <ClientOnly>
                <LightPlanner :lat="trip.latitude" :lng="trip.longitude" :date="localDate" fixed-date />
              </ClientOnly>
              <p class="mt-3 border-t border-line/70 pt-3 text-xs leading-relaxed text-ink-soft">{{ t('trip.lightHint') }}</p>
            </div>
          </section>

          <section v-if="trip.targetSpecies.length">
            <h2 class="text-xl font-bold sm:text-2xl">{{ t('trip.targets') }}</h2>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <NuxtLinkLocale
                v-for="s in trip.targetSpecies"
                :key="s.id"
                :to="`/species/${s.id}`"
                class="group flex items-center justify-between gap-3 rounded-xl border border-line/80 bg-white px-4 py-3.5 transition hover:border-forest-300 hover:shadow-[var(--shadow-card)]"
              >
                <span class="min-w-0">
                  <span class="block truncate font-semibold">{{ speciesName(s) }}</span>
                  <span class="block truncate text-xs text-muted italic">{{ s.scientificName }}</span>
                </span>
                <span class="flex shrink-0 items-center gap-1 text-xs font-medium text-forest-600">
                  {{ t('trip.speciesGuide') }}<ArrowRightIcon class="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </NuxtLinkLocale>
            </div>
          </section>

          <section v-if="gear.length">
            <h2 class="flex items-center gap-2 text-xl font-bold sm:text-2xl"><WrenchScrewdriverIcon class="size-5 text-forest-500" />{{ t('trip.gear') }}</h2>
            <ul class="mt-4 flex flex-wrap gap-2">
              <li v-for="g in gear" :key="g" class="inline-flex items-center gap-1.5 rounded-lg border border-line/80 bg-white px-3 py-2 text-sm text-ink-soft">
                <CheckIcon class="size-4 text-forest-500" />{{ g }}
              </li>
            </ul>
          </section>

          <section v-if="trip.outings?.length">
            <h2 class="text-xl font-bold sm:text-2xl">{{ t('trip.outings') }}</h2>
            <p class="mt-1 text-sm text-ink-soft">{{ t('trip.outingsHint') }}</p>
            <div class="mt-5 grid gap-4 sm:grid-cols-2"><OutingCard v-for="o in trip.outings" :key="o.id" :outing="o" /></div>
          </section>
          <section v-if="trip.album.length || trip.past">
            <h2 class="text-xl font-bold sm:text-2xl">{{ t('trip.album', { n: trip.album.length }) }}</h2>
            <p class="mt-1 text-sm text-ink-soft">{{ t('trip.albumHint') }}</p>
            <div v-if="trip.album.length" class="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3"><PhotoCard v-for="p in trip.album" :key="p.id" :photo="p" /></div>
          </section>
        </div>

        <!-- Sidebar: sign-up + logistics -->
        <aside class="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div id="signup" class="scroll-mt-24 rounded-[var(--radius-card)] border border-line/80 bg-white p-5 shadow-[var(--shadow-card)]">
            <div class="flex items-baseline justify-between gap-3">
              <p class="text-sm font-semibold">{{ trip.past ? t('trip.members') : t('trip.signup') }}</p>
              <p v-if="trip.waitlistCount" class="text-xs text-muted">{{ t('trip.waitlistCount', { n: trip.waitlistCount }) }}</p>
            </div>
            <p class="mt-3 flex items-baseline gap-1.5">
              <span class="font-serif text-3xl font-black tabular-nums">{{ trip.goingCount }}</span>
              <span class="text-sm text-muted tabular-nums">/ {{ trip.capacity }}</span>
              <span v-if="open" class="ml-auto text-sm font-medium" :class="spotsLeft ? 'text-forest-600' : 'text-rust-600'">{{ spotsLeft ? t('trip.spotsShort', { n: spotsLeft }) : t('trip.fullShort') }}</span>
            </p>
            <div class="mt-2 h-2 overflow-hidden rounded-full bg-paper-2">
              <div class="h-full rounded-full transition-[width] duration-500" :class="spotsLeft || trip.past ? 'bg-forest-500' : 'bg-rust-500'" :style="{ width: `${fill}%` }" />
            </div>

            <template v-if="open">
              <p v-if="isOrganizer" class="mt-4 flex items-center justify-center gap-2 rounded-lg bg-ochre-100 px-3 py-2.5 text-sm font-medium text-ochre-700">{{ t('trip.hosting') }}</p>
              <button v-else-if="!trip.myStatus" type="button" class="btn btn-primary mt-4 w-full py-3 text-[15px]" @click="join">{{ spotsLeft ? t('trip.join') : t('trip.joinWaitlist') }}</button>
              <div v-else class="mt-4 space-y-1">
                <p class="flex items-center justify-center gap-2 rounded-lg bg-forest-100 px-3 py-2.5 text-sm font-medium text-forest-800">
                  <CheckCircleIcon class="size-5" />{{ trip.myStatus === 'GOING' ? t('trip.youreGoing') : t('trip.youreWaitlisted') }}
                </p>
                <button type="button" class="btn btn-ghost btn-sm w-full" @click="leave">{{ t('trip.leave') }}</button>
              </div>
              <button v-if="isOrganizer || auth.isAdmin" type="button" class="btn btn-ghost btn-sm mt-1 w-full text-rust-600 hover:bg-rust-100 hover:text-rust-600" @click="cancel">{{ t('trip.cancel') }}</button>
            </template>

            <div v-if="trip.members.length" class="mt-5 border-t border-line/70 pt-4">
              <p v-if="!trip.past" class="mb-2.5 text-xs font-semibold text-muted">{{ t('trip.members') }}</p>
              <ul class="flex flex-wrap gap-1.5">
                <li v-for="m in trip.members" :key="m.id">
                  <NuxtLinkLocale :to="`/users/${m.id}`" class="flex items-center gap-1.5 rounded-full border border-line/70 py-0.5 pr-2.5 pl-0.5 text-xs text-ink-soft transition hover:border-forest-300 hover:text-ink" :title="m.username">
                    <UserAvatar :index="m.avatarIndex" :src="m.avatarUrl" :name="m.username" :size="22" />{{ m.username }}
                  </NuxtLinkLocale>
                </li>
              </ul>
            </div>
          </div>

          <div class="overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-white">
            <ClientOnly><StaticPinMap :lat="trip.latitude" :lng="trip.longitude" :zoom="12" class="h-44! rounded-none!" /></ClientOnly>
            <div class="p-5">
              <p class="text-xs font-semibold text-muted">{{ t('trip.meetingTitle') }}</p>
              <p class="mt-1.5 flex gap-2 text-sm font-medium">
                <MapPinIcon class="mt-0.5 size-4 shrink-0 text-forest-500" />
                <span>{{ trip.meetingPoint }}<NuxtLinkLocale v-if="trip.place" :to="`/places/${trip.place.slug}`" class="mt-0.5 block text-xs font-medium text-forest-600 hover:underline">{{ t('trip.atPlace', { name: trip.place.name }) }}</NuxtLinkLocale></span>
              </p>
              <div class="mt-4 grid gap-2" :class="trip.past ? 'grid-cols-1' : 'grid-cols-2'">
                <a :href="directions" target="_blank" rel="noopener" class="btn btn-outline btn-sm">{{ t('trip.directions') }}<ArrowTopRightOnSquareIcon class="size-3.5" /></a>
                <button v-if="!trip.past" type="button" class="btn btn-outline btn-sm" @click="addToCalendar"><CalendarDaysIcon class="size-3.5" />{{ t('trip.calendar') }}</button>
              </div>
            </div>
          </div>

          <NuxtLinkLocale
            v-if="trip.discussionId"
            :to="`/community/posts/${trip.discussionId}`"
            class="group flex items-center gap-3 rounded-[var(--radius-card)] border border-line/80 bg-white p-4 text-sm transition hover:border-forest-300"
          >
            <span class="grid size-9 place-items-center rounded-full bg-forest-100 text-forest-700"><ChatBubbleLeftRightIcon class="size-5" /></span>
            <span class="flex-1 font-medium">{{ t('trip.discussion') }}</span>
            <ChevronRightIcon class="size-4 text-muted transition-transform group-hover:translate-x-0.5" />
          </NuxtLinkLocale>
        </aside>
      </div>

      <!-- Mobile: the sign-up action stays within reach -->
      <div
        v-if="open && !isOrganizer"
        class="fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(28_36_32/0.25)] backdrop-blur lg:hidden"
      >
        <div class="mx-auto flex max-w-xl items-center gap-3">
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold">{{ dateText }}</p>
            <p class="text-xs" :class="spotsLeft ? 'text-ink-soft' : 'text-rust-600'">{{ spotsText }}</p>
          </div>
          <button v-if="!trip.myStatus" type="button" class="btn btn-primary shrink-0 px-6" @click="join">{{ spotsLeft ? t('trip.join') : t('trip.joinWaitlist') }}</button>
          <a v-else href="#signup" class="flex shrink-0 items-center gap-1.5 rounded-full bg-forest-100 px-4 py-2.5 text-sm font-medium text-forest-800">
            <CheckCircleIcon class="size-4" />{{ t(`trip.status.${trip.myStatus}`) }}
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
