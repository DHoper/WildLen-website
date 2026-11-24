<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ArrowRightIcon, CameraIcon, ChatBubbleLeftRightIcon, ClockIcon, InformationCircleIcon, MapIcon, MapPinIcon, ShieldCheckIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import OutingCard from '~/components/outing/OutingCard.vue'
import AuthorLine from '~/components/content/AuthorLine.vue'
import TripCard from '~/components/trip/TripCard.vue'
import PlaceCard from '~/components/place/PlaceCard.vue'
import SpeciesMonthChart from '~/components/place/SpeciesMonthChart.vue'
import ShootingWindow from '~/components/place/ShootingWindow.vue'
import SunBearingMap from '~/components/place/SunBearingMap.vue'
import { sized } from '~/utils/image'

/**
 * A place: what is recorded there and when, the light, how to get there and how to behave,
 * and links to the observations, species, photographers, trips and discussions tied to it.
 * Only records allowed by the place-privacy rule appear here (enforced by the API).
 */
const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { t } = useI18n()
const { placeApi } = useApi()
const { formatDate, speciesName, shortAgo } = useFormat()

const query = useQuery({ queryKey: computed(() => ['place', slug.value]), queryFn: () => placeApi.get(slug.value) })
useServerPrefetch(query)
const place = computed(() => query.data.value)
const notFound = computed(() => query.error.value instanceof ApiError && query.error.value.status === 404)

/** Below these counts a module has nothing meaningful to show and is left out. */
const MIN_CHART = 10
const MIN_WINDOW = 8
const MIN_FOCAL = 5
const timed = computed(() => place.value?.hours.reduce((a, b) => a + b, 0) ?? 0)
const windowSpecies = computed(() =>
  (place.value?.species ?? [])
    .filter((s) => s.hours.reduce((a, b) => a + b, 0) >= 3)
    .slice(0, 12)
    .map((s) => ({ id: s.species.id, name: speciesName(s.species), hours: s.hours }))
)
const focalTotal = computed(() => place.value?.focalLengths.reduce((a, b) => a + b.count, 0) ?? 0)
const topFocal = computed(() => [...(place.value?.focalLengths ?? [])].sort((a, b) => b.count - a.count).slice(0, 6))
const imported = computed(() => place.value?.sources.reduce((a, s) => a + s.observationCount, 0) ?? 0)
const trips = computed(() => [...(place.value?.trips.upcoming ?? []), ...(place.value?.trips.past ?? [])])
/** Shared by the shooting window and the sun-bearing map. */
const planDate = ref('')

usePageSeo(() => ({
  title: place.value ? `${place.value.name} · ${t('place.seoSuffix')}` : null,
  description: place.value?.description?.slice(0, 150) ?? null,
  image: place.value?.cover ? sized(place.value.cover.url, 1200) : null
}))
</script>

<template>
  <div>
    <div v-if="notFound" class="container-page py-16">
      <StateBlock :title="t('place.notFound')" :message="t('place.notFoundHint')">
        <NuxtLinkLocale :to="{ path: '/explore', query: { tab: 'places' } }" class="btn btn-primary">{{ t('place.allPlaces') }}</NuxtLinkLocale>
      </StateBlock>
    </div>
    <div v-else-if="query.isError.value" class="container-page py-16"><StateBlock kind="error" :title="t('place.loadFailed')" @retry="query.refetch()" /></div>
    <div v-else-if="!place" class="container-page py-8"><div class="h-[40vh] animate-pulse rounded-2xl bg-paper-2" /></div>

    <template v-else>
      <!-- Header -->
      <header class="relative overflow-hidden bg-forest-950 text-white">
        <img v-if="place.cover" :src="sized(place.cover.url, 1800)" :alt="place.name" class="absolute inset-0 size-full object-cover opacity-70" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
        <div class="container-page relative flex min-h-[44vh] flex-col justify-end pt-16 pb-8">
          <nav class="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-white/70" :aria-label="t('place.breadcrumb')">
            <NuxtLinkLocale :to="{ path: '/explore', query: { tab: 'places' } }" class="hover:text-white">{{ t('place.allPlaces') }}</NuxtLinkLocale>
            <span aria-hidden="true">/</span>
            <NuxtLinkLocale :to="{ path: '/explore', query: { tab: 'places', area: place.area } }" class="hover:text-white">{{ t(`area.${place.area}`) }}</NuxtLinkLocale>
          </nav>
          <p class="flex flex-wrap items-center gap-2 text-xs">
            <span class="rounded-full bg-white/15 px-2.5 py-0.5 font-medium backdrop-blur">{{ t(`place.kind.${place.kind}`) }}</span>
            <span v-if="place.status === 'PROPOSED'" class="rounded-full bg-ochre-500 px-2.5 py-0.5 font-medium">{{ t('place.proposed') }}</span>
          </p>
          <h1 class="mt-3 font-serif text-4xl font-black sm:text-5xl">{{ place.name }}</h1>
          <p class="mt-2 flex items-center gap-1.5 text-white/80"><MapPinIcon class="size-4" />{{ place.region }}</p>
          <dl class="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            <div><dd class="text-2xl font-bold tabular-nums">{{ place.stats.observationCount }}</dd><dt class="text-xs text-white/70">{{ t('place.stats.observations') }}</dt></div>
            <div><dd class="text-2xl font-bold tabular-nums">{{ place.stats.speciesCount }}</dd><dt class="text-xs text-white/70">{{ t('place.stats.species') }}</dt></div>
            <div v-if="place.stats.lastObservedAt"><dd class="text-2xl font-bold">{{ shortAgo(place.stats.lastObservedAt) }}</dd><dt class="text-xs text-white/70">{{ t('place.stats.last') }}</dt></div>
          </dl>
          <p v-if="place.cover?.credit" class="absolute right-4 bottom-3 text-[11px] text-white/60">
            {{ t('source.photoBy', { name: place.cover.credit }) }}<template v-if="place.cover.license"> · {{ t(`license.${place.cover.license}`) }}</template>
          </p>
        </div>
      </header>

      <div class="container-page grid gap-x-10 gap-y-12 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="min-w-0 space-y-14">
          <!-- Reserved: condition reports from the last 7 days (redesign v4 §4.1, phase 4). -->

          <section v-if="place.stats.observationCount >= MIN_CHART">
            <h2 class="text-2xl font-black">{{ t('place.chart.title') }}</h2>
            <p class="mt-1 mb-5 text-sm text-ink-soft">{{ t('place.chart.desc') }}</p>
            <SpeciesMonthChart :rows="place.species" :months="place.months" />
          </section>
          <p v-else class="rounded-xl bg-paper-2/70 p-5 text-sm text-ink-soft">{{ t('place.chart.tooFew', { n: MIN_CHART }) }}</p>

          <section v-if="timed >= MIN_WINDOW">
            <h2 class="flex items-center gap-2 text-2xl font-black"><ClockIcon class="size-6 text-ochre-500" />{{ t('place.window.title') }}</h2>
            <p class="mt-1 mb-5 text-sm text-ink-soft">{{ t('place.window.desc') }}</p>
            <ClientOnly>
              <ShootingWindow v-model:date="planDate" :lat="place.latitude" :lng="place.longitude" :time-zone="place.timezone" :hours="place.hours" :species="windowSpecies" />
              <template #fallback><div class="h-60 animate-pulse rounded-xl bg-paper-2" /></template>
            </ClientOnly>
          </section>

          <section>
            <h2 class="text-2xl font-black">{{ t('place.sun.title') }}</h2>
            <p class="mt-1 mb-5 text-sm text-ink-soft">{{ t('place.sun.desc') }}</p>
            <ClientOnly>
              <SunBearingMap v-model:date="planDate" :lat="place.latitude" :lng="place.longitude" :radius-m="place.radiusM" :time-zone="place.timezone" />
              <template #fallback><div class="h-72 animate-pulse rounded-xl bg-forest-100" /></template>
            </ClientOnly>
          </section>

          <section v-if="place.photos.length">
            <div class="mb-5 flex items-end justify-between gap-4">
              <h2 class="text-2xl font-black">{{ t('place.recent') }}</h2>
              <NuxtLinkLocale :to="{ path: '/gallery', query: { place: place.slug } }" class="btn btn-ghost btn-sm">{{ t('place.allObservations', { n: place.stats.observationCount }, place.stats.observationCount) }} <ArrowRightIcon class="size-4" /></NuxtLinkLocale>
            </div>
            <div class="columns-2 gap-4 md:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid"><PhotoCard v-for="p in place.photos" :key="p.id" :photo="p" /></div>
          </section>

          <section v-if="place.outings.length">
            <h2 class="mb-5 text-2xl font-black">{{ t('place.outings') }}</h2>
            <div class="grid gap-4 sm:grid-cols-2"><OutingCard v-for="o in place.outings" :key="o.id" :outing="o" /></div>
          </section>

          <section v-if="trips.length">
            <h2 class="mb-5 text-2xl font-black">{{ t('place.trips') }}</h2>
            <div class="grid gap-4 sm:grid-cols-2"><TripCard v-for="trip in trips" :key="trip.id" :trip="trip" compact /></div>
          </section>

          <section v-if="place.discussions.length">
            <h2 class="mb-4 flex items-center gap-2 text-2xl font-black"><ChatBubbleLeftRightIcon class="size-6 text-forest-500" />{{ t('place.discussions') }}</h2>
            <ul class="divide-y divide-line rounded-xl bg-white ring-1 ring-line">
              <li v-for="d in place.discussions" :key="d.id">
                <NuxtLinkLocale :to="`/community/posts/${d.id}`" class="flex items-center justify-between gap-4 px-4 py-3 hover:bg-paper-2/60">
                  <span class="truncate font-medium">{{ d.title }}</span>
                  <span class="shrink-0 text-xs text-muted">{{ t('place.replies', { n: d.replyCount }, d.replyCount) }} · {{ shortAgo(d.lastActivityAt) }}</span>
                </NuxtLinkLocale>
              </li>
            </ul>
          </section>
        </div>

        <aside class="space-y-6">
          <div class="flex flex-col gap-2">
            <NuxtLinkLocale :to="{ path: '/gallery/new', query: { place: place.slug } }" class="btn btn-primary"><CameraIcon class="size-4" />{{ t('place.actions.upload') }}</NuxtLinkLocale>
            <NuxtLinkLocale :to="{ path: '/trips/new', query: { lat: place.latitude, lng: place.longitude } }" class="btn btn-outline"><UsersIcon class="size-4" />{{ t('place.actions.trip') }}</NuxtLinkLocale>
          </div>

          <div v-if="place.description" class="card p-5">
            <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('place.about') }}</h2>
            <p class="mt-3 leading-relaxed text-ink-soft">{{ place.description }}</p>
          </div>

          <div v-if="place.access || place.guidelines.length" class="card space-y-4 p-5 text-sm">
            <div v-if="place.access">
              <h2 class="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase"><MapIcon class="size-4" />{{ t('place.access') }}</h2>
              <p class="mt-2 leading-relaxed">{{ place.access.transport }}</p>
              <p v-if="place.access.hours" class="mt-2 leading-relaxed text-ink-soft">{{ place.access.hours }}</p>
            </div>
            <div v-if="place.guidelines.length">
              <h2 class="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted uppercase"><ShieldCheckIcon class="size-4" />{{ t('place.guidelines') }}</h2>
              <ul class="mt-2 list-disc space-y-1.5 pl-4 leading-relaxed text-ink-soft"><li v-for="g in place.guidelines" :key="g">{{ g }}</li></ul>
            </div>
            <p class="flex gap-1.5 border-t border-line pt-3 text-[11px] text-muted"><InformationCircleIcon class="size-4 shrink-0" />{{ t('place.accessNote') }}</p>
          </div>

          <div class="card space-y-3 p-5 text-sm">
            <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('place.data') }}</h2>
            <p class="text-ink-soft">{{ t('place.dataSummary', { n: place.stats.observationCount, since: place.stats.firstObservedAt ? formatDate(place.stats.firstObservedAt) : '—' }, place.stats.observationCount) }}</p>
            <p v-for="s in place.sources" :key="s.name" class="text-ink-soft">{{ t('place.dataSource', { n: s.observationCount, source: s.name, people: s.observerCount }, s.observerCount) }}</p>
            <p v-if="place.stats.observationCount - imported > 0" class="text-ink-soft">{{ t('place.dataMembers', { n: place.stats.observationCount - imported }) }}</p>
            <p class="text-[11px] text-muted">{{ t('place.privacy') }}</p>
          </div>

          <div v-if="place.photographers.length" class="card p-5">
            <h2 class="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">{{ t('place.photographers') }}</h2>
            <ul class="space-y-3">
              <li v-for="p in place.photographers" :key="p.author.id" class="flex items-center justify-between gap-3">
                <AuthorLine :author="p.author" :size="32" />
                <span class="shrink-0 text-xs text-muted">{{ t('place.nRecords', { n: p.count }, p.count) }}</span>
              </li>
            </ul>
          </div>

          <div v-if="focalTotal >= MIN_FOCAL" class="card p-5 text-sm">
            <h2 class="mb-3 text-xs font-semibold tracking-wider text-muted uppercase">{{ t('place.focal') }}</h2>
            <div class="flex flex-wrap gap-1.5">
              <span v-for="f in topFocal" :key="f.mm" class="rounded-full bg-paper-2 px-2.5 py-1 font-mono text-xs">{{ f.mm }}mm <span class="text-muted">{{ f.count }}</span></span>
            </div>
            <ul v-if="place.lenses.length" class="mt-3 space-y-1">
              <li v-for="l in place.lenses" :key="l.name" class="flex justify-between gap-2">
                <NuxtLinkLocale :to="{ path: '/gallery', query: l.slug ? { gear: l.slug } : { lens: l.name } }" class="truncate hover:text-forest-600">{{ l.name }}</NuxtLinkLocale>
                <span class="shrink-0 text-xs text-muted">{{ l.count }}</span>
              </li>
            </ul>
          </div>

          <div v-if="place.nearby.length" class="card p-3">
            <h2 class="px-2 pt-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">{{ t('place.nearby', { area: t(`area.${place.area}`) }) }}</h2>
            <PlaceCard v-for="n in place.nearby" :key="n.id" :place="n" compact />
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>
