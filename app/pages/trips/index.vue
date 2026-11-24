<script setup lang="ts">
import { computed, ref } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { PlusIcon } from '@heroicons/vue/20/solid'
import { ListBulletIcon, MapIcon, MapPinIcon } from '@heroicons/vue/24/outline'
import type { TripSummary } from '~/api'
import TripCard from '~/components/trip/TripCard.vue'
import PinsMap from '~/components/map/PinsMap.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import Pager from '~/components/ui/Pager.vue'
import CommunityHeader from '~/components/community/CommunityHeader.vue'
import { zoneAt } from '~/utils/light'
import { fmtMonthShort, zonedParts } from '~/utils/datetime'

const { t, locale } = useI18n()
const auth = useAuthStore()
const { tripApi } = useApi()
const { state, set } = useRouteQuery({ when: 'upcoming', page: 1 })
const trips = useQuery({
  queryKey: computed(() => ['trips', state.value]),
  queryFn: () =>
    tripApi.list({
      when: state.value.when as 'upcoming' | 'past' | 'mine',
      page: state.value.page
    }),
  placeholderData: keepPreviousData
})
useServerPrefetch(trips)

const items = computed(() => trips.data.value?.items ?? [])

/** Trips grouped by the month they start in (in the meeting point's own time zone). */
const groups = computed(() => {
  const out: { key: string; label: string; trips: TripSummary[] }[] = []
  for (const tr of items.value) {
    const p = zonedParts(tr.startsAt, zoneAt(tr.latitude, tr.longitude, new Date(tr.startsAt)).timeZone)
    const key = `${p.year}-${p.month}`
    let g = out.find((x) => x.key === key)
    if (!g) {
      const label = locale.value.startsWith('en') ? `${fmtMonthShort(p.month, locale.value)} ${p.year}` : `${p.year} 年 ${p.month} 月`
      g = { key, label, trips: [] }
      out.push(g)
    }
    g.trips.push(tr)
  }
  return out
})

const active = ref<number | null>(null)
const pins = computed(() =>
  items.value.map((tr) => ({
    id: tr.id,
    lat: tr.latitude,
    lng: tr.longitude,
    label: String(zonedParts(tr.startsAt, zoneAt(tr.latitude, tr.longitude, new Date(tr.startsAt)).timeZone).day)
  }))
)
const activeTrip = computed(() => items.value.find((tr) => tr.id === active.value) ?? items.value[0] ?? null)

/** Small screens switch between the list and the map; large screens show both. */
const view = ref<'list' | 'map'>('list')
const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches

// Hovering a card highlights its pin; clicking a pin brings its card into view (or previews it under the mobile map).
const selectPin = (id: number | string) => {
  active.value = Number(id)
  if (isWide()) document.getElementById(`trip-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
const TABS = computed(() => (auth.user ? ['upcoming', 'mine', 'past'] : ['upcoming', 'past']))

usePageSeo(() => ({ title: t('trip.title'), description: t('trip.desc') }))
</script>

<template>
  <div>
    <CommunityHeader active="trips" :description="t('trip.desc')">
      <template #actions>
        <NuxtLinkLocale :to="{ path: '/explore', query: { tab: 'trips' } }" class="btn btn-outline"
          ><MapIcon class="size-4" />{{ t('trip.onMap') }}</NuxtLinkLocale
        >
        <NuxtLinkLocale to="/trips/new" class="btn btn-primary shadow-sm"
          ><PlusIcon class="size-4" />{{ t('trip.new') }}</NuxtLinkLocale
        >
      </template>
    </CommunityHeader>

    <div class="container-page py-6 sm:py-8">
      <!-- Toolbar: when-filter · result count · list/map switch (small screens) -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-full border border-line bg-white p-1 shadow-xs" role="tablist" :aria-label="t('trip.title')">
          <button
            v-for="w in TABS"
            :key="w"
            type="button"
            role="tab"
            :aria-selected="state.when === w"
            class="rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors sm:px-4"
            :class="state.when === w ? 'bg-forest-800 text-paper shadow-sm' : 'text-ink-soft hover:bg-paper-2 hover:text-ink'"
            @click="set({ when: w, page: 1 })"
          >
            {{ t(`trip.tabs.${w}`) }}
          </button>
        </div>
        <div class="flex items-center gap-3">
          <p v-if="trips.data.value?.total" class="hidden text-sm text-muted sm:block">{{ t('trip.count', { n: trips.data.value.total }) }}</p>
          <div class="inline-flex rounded-full border border-line bg-white p-1 lg:hidden">
            <button
              v-for="v in (['list', 'map'] as const)"
              :key="v"
              type="button"
              class="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors"
              :class="view === v ? 'bg-paper-2 text-ink' : 'text-muted hover:text-ink'"
              :aria-pressed="view === v"
              @click="view = v"
            >
              <component :is="v === 'list' ? ListBulletIcon : MapIcon" class="size-4" />{{ t(`trip.view.${v}`) }}
            </button>
          </div>
        </div>
      </div>

      <div class="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] xl:grid-cols-[minmax(0,1fr)_460px]">
        <!-- List -->
        <div class="min-w-0" :class="{ 'hidden lg:block': view === 'map' }">
          <StateBlock
            v-if="trips.isError.value"
            kind="error"
            :title="t('trip.loadFailed')"
            @retry="trips.refetch()"
          />
          <div v-else-if="trips.isPending.value" class="space-y-4" aria-hidden="true">
            <div v-for="i in 3" :key="i" class="flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-white sm:flex-row">
              <div class="aspect-[16/9] animate-pulse bg-paper-2 sm:aspect-auto sm:h-48 sm:w-56" />
              <div class="flex-1 space-y-3 p-5">
                <div class="h-4 w-14 animate-pulse rounded-full bg-paper-2" />
                <div class="h-5 w-3/4 animate-pulse rounded bg-paper-2" />
                <div class="h-3.5 w-1/2 animate-pulse rounded bg-paper-2" />
                <div class="h-3.5 w-2/5 animate-pulse rounded bg-paper-2" />
              </div>
            </div>
          </div>
          <div v-else-if="!items.length" class="rounded-[var(--radius-card)] border border-dashed border-line bg-white/50">
            <StateBlock :title="t(`trip.empty.${state.when}`)" :message="state.when !== 'past' ? t('trip.form.intro') : ''">
              <NuxtLinkLocale v-if="state.when !== 'past'" to="/trips/new" class="btn btn-primary"><PlusIcon class="size-4" />{{ t('trip.new') }}</NuxtLinkLocale>
            </StateBlock>
          </div>
          <div v-else class="space-y-8 transition-opacity" :class="{ 'opacity-60': trips.isPlaceholderData.value }">
            <section v-for="g in groups" :key="g.key" :aria-label="g.label">
              <h2 class="flex items-center gap-3 font-sans text-sm font-semibold tracking-normal text-ink">
                {{ g.label }}
                <span class="rounded-full bg-paper-2 px-2 py-0.5 text-xs font-medium text-muted tabular-nums">{{ g.trips.length }}</span>
                <span class="h-px flex-1 bg-line/80" />
              </h2>
              <ol class="mt-4 space-y-4">
                <li
                  v-for="trip in g.trips"
                  :id="`trip-${trip.id}`"
                  :key="trip.id"
                  class="scroll-mt-28"
                  @mouseenter="active = trip.id"
                  @focusin="active = trip.id"
                >
                  <TripCard :trip="trip" horizontal :active="active === trip.id" />
                </li>
              </ol>
            </section>
          </div>
          <Pager
            v-if="trips.data.value"
            class="mt-10"
            :page="state.page"
            :total-pages="trips.data.value.totalPages"
            @change="(p) => set({ page: p })"
          />
        </div>

        <!-- Map -->
        <div :class="view === 'map' ? 'block' : 'hidden lg:block'">
          <div class="lg:sticky lg:top-24">
            <div class="relative h-[62dvh] overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-forest-100 shadow-[var(--shadow-card)] lg:h-[calc(100dvh-8rem)] lg:max-h-[780px]">
              <ClientOnly>
                <PinsMap :pins="pins" :active="active" class="rounded-none!" @select="selectPin" />
              </ClientOnly>
              <p
                v-if="pins.length"
                class="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-ink shadow-md ring-1 ring-black/5 backdrop-blur"
              >
                <MapPinIcon class="size-3.5 text-ochre-600" />{{ t('trip.pinsCount', { n: pins.length }) }}
              </p>
            </div>
            <!-- Mobile: preview of the selected pin -->
            <div v-if="activeTrip" class="mt-4 lg:hidden">
              <TripCard :trip="activeTrip" compact />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
