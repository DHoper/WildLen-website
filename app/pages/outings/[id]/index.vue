<script setup lang="ts">
import { computed } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeftIcon, ArrowRightIcon, CalendarDaysIcon, CameraIcon, CloudIcon, MapIcon, MapPinIcon, PencilSquareIcon, TrashIcon, UsersIcon } from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import AuthorLine from '~/components/content/AuthorLine.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import RichContent from '~/components/content/RichContent.vue'
import StaticPinMap from '~/components/map/StaticPinMap.vue'
import LightPlanner from '~/components/light/LightPlanner.vue'
import StatusBadge from '~/components/species/StatusBadge.vue'
import { fmtDate, fmtTime, zonedParts } from '~/utils/datetime'
import { sized } from '~/utils/image'

/**
 * A field journal: when and where, the weather and light that day, the observations, the full
 * species list (including species seen or heard but not photographed), and the notes. Links to
 * the place, the trip, the species and the photographer.
 */
const id = useRouteId()
const { t, locale } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const localePath = useLocalePath()
const { outingApi } = useApi()
const { speciesName, authorName } = useFormat()
const back = useBack('/gallery')

const query = useQuery({ queryKey: computed(() => ['outing', id.value]), queryFn: () => outingApi.get(id.value) })
useServerPrefetch(query)
const outing = computed(() => query.data.value)
const notFound = computed(() => query.error.value instanceof ApiError && query.error.value.status === 404)
const isDraft = computed(() => outing.value?.status === 'DRAFT')

/** Times are local to the outing's location. */
const when = computed(() => {
  const o = outing.value
  if (!o) return ''
  const sameDay = fmtDate(o.startedAt, locale.value, o.timezone) === fmtDate(o.endedAt, locale.value, o.timezone)
  return sameDay
    ? `${fmtDate(o.startedAt, locale.value, o.timezone)} ${fmtTime(o.startedAt, o.timezone)}–${fmtTime(o.endedAt, o.timezone)}`
    : `${fmtDate(o.startedAt, locale.value, o.timezone)} ${fmtTime(o.startedAt, o.timezone)} – ${fmtDate(o.endedAt, locale.value, o.timezone)} ${fmtTime(o.endedAt, o.timezone)}`
})
const hours = computed(() => (outing.value ? Math.max(0, (Date.parse(outing.value.endedAt) - Date.parse(outing.value.startedAt)) / 3600_000) : 0))
const localDay = computed(() => {
  const o = outing.value
  if (!o) return ''
  const p = zonedParts(o.startedAt, o.timezone)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
})
const photographed = computed(() => outing.value?.species.filter((s) => s.photoCount > 0).length ?? 0)
/** First observation of a species on this journal (for the camera link in the species list). */
const photoOf = (speciesId: number) => outing.value?.observations.find((p) => p.species?.id === speciesId)?.id

const remove = async () => {
  const ok = await ui.confirm({ title: t('outing.deleteTitle'), message: isDraft.value ? t('outing.deleteDraftMessage') : t('outing.deleteMessage'), confirmText: t('common.delete'), danger: true })
  if (!ok) return
  try {
    await outingApi.remove(id.value)
    qc.invalidateQueries({ queryKey: ['outings'] })
    ui.toast(t('outing.deleted'))
    navigateTo(localePath('/gallery'), { replace: true })
  } catch (err) {
    ui.toastError(err)
  }
}

usePageSeo(() => ({
  title: outing.value ? `${outing.value.title} · ${t('outing.seoSuffix')}` : null,
  description: outing.value ? `${when.value} · ${outing.value.place?.name ?? outing.value.locationName}` : null,
  image: outing.value?.observations[0]?.cover ? sized(outing.value.observations[0].cover.url, 1200) : null,
  type: 'article'
}))
</script>

<template>
  <div class="container-page py-8">
    <StateBlock v-if="notFound" :title="t('outing.notFound')" :message="t('outing.notFoundHint')" />
    <StateBlock v-else-if="query.isError.value" kind="error" :title="t('outing.loadFailed')" @retry="query.refetch()" />
    <div v-else-if="!outing" class="h-96 animate-pulse rounded-2xl bg-paper-2" />

    <template v-else>
      <button type="button" class="btn btn-ghost btn-sm mb-4 -ml-3" @click="back"><ArrowLeftIcon class="size-4" /> {{ t('common.back') }}</button>

      <div v-if="isDraft" class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ochre-100/70 px-5 py-3 text-sm text-ochre-800">
        <span>{{ t('outing.draftNotice') }}</span>
        <NuxtLinkLocale :to="`/outings/${outing.id}/edit`" class="btn btn-primary btn-sm">{{ t('outingNew.resume') }}</NuxtLinkLocale>
      </div>

      <!-- Main column flows on its own; the sidebar is a separate column (no row alignment). -->
      <div class="grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div class="min-w-0 space-y-12">
          <header>
            <p class="eyebrow">{{ t('outing.eyebrow') }}</p>
            <h1 class="mt-2 font-serif text-4xl font-black">{{ outing.title }}</h1>
            <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
              <span class="flex items-center gap-1.5"><CalendarDaysIcon class="size-4 text-forest-500" />{{ when }}</span>
              <NuxtLinkLocale v-if="outing.place" :to="`/places/${outing.place.slug}`" class="flex items-center gap-1.5 font-medium text-forest-700 hover:underline"><MapIcon class="size-4" />{{ outing.place.name }}</NuxtLinkLocale>
              <span v-else class="flex items-center gap-1.5"><MapPinIcon class="size-4 text-ochre-500" />{{ outing.locationName }}</span>
              <NuxtLinkLocale v-if="outing.trip" :to="`/trips/${outing.trip.id}`" class="flex items-center gap-1.5 hover:text-forest-700"><UsersIcon class="size-4" />{{ outing.trip.title }}</NuxtLinkLocale>
            </div>
            <dl class="mt-6 flex flex-wrap gap-x-8 gap-y-3">
              <div v-if="outing.observations.length"><dd class="text-2xl font-bold tabular-nums">{{ outing.observations.length }}</dd><dt class="text-xs text-muted">{{ t('outing.stats.observations') }}</dt></div>
              <div><dd class="text-2xl font-bold tabular-nums">{{ outing.species.length }}</dd><dt class="text-xs text-muted">{{ t('outing.stats.species') }}</dt></div>
              <div><dd class="text-2xl font-bold tabular-nums">{{ hours.toFixed(1) }}</dd><dt class="text-xs text-muted">{{ t('outing.stats.hours') }}</dt></div>
              <div v-if="outing.distanceKm"><dd class="text-2xl font-bold tabular-nums">{{ outing.distanceKm }}</dd><dt class="text-xs text-muted">{{ t('outing.stats.km') }}</dt></div>
            </dl>
            <div v-if="outing.weather" class="mt-5 flex flex-wrap items-center gap-2 text-sm" :title="t('outing.weatherSource')">
              <CloudIcon class="size-5 text-muted" />
              <span v-if="outing.weather.temperatureMin !== null" class="rounded-full bg-white px-3 py-1 ring-1 ring-line">{{ outing.weather.temperatureMin }}–{{ outing.weather.temperatureMax }}°C</span>
              <span v-if="outing.weather.cloudCover !== null" class="rounded-full bg-white px-3 py-1 ring-1 ring-line">{{ t('outing.weather.cloud', { n: outing.weather.cloudCover }) }}</span>
              <span v-if="outing.weather.windSpeed !== null" class="rounded-full bg-white px-3 py-1 ring-1 ring-line">{{ t('outing.weather.wind', { n: outing.weather.windSpeed }) }}</span>
              <span v-if="outing.weather.precipitation !== null" class="rounded-full bg-white px-3 py-1 ring-1 ring-line">{{ t('outing.weather.rain', { n: outing.weather.precipitation }) }}</span>
            </div>
          </header>

          <section v-if="outing.observations.length">
            <h2 class="mb-5 text-2xl font-black">{{ t('outing.observations') }}</h2>
            <div class="columns-2 gap-4 md:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid"><PhotoCard v-for="p in outing.observations" :key="p.id" :photo="p" /></div>
          </section>

          <!-- A checklist journal: the species list is the main content -->
          <section v-else>
            <h2 class="flex flex-wrap items-baseline justify-between gap-2 text-2xl font-black">
              {{ t('outing.checklist') }}
              <span class="text-sm font-normal text-muted">{{ t('outing.speciesCount', { n: outing.species.length }, outing.species.length) }}</span>
            </h2>
            <table v-if="outing.species.length" class="mt-4 w-full text-sm">
              <thead>
                <tr class="border-b border-line text-left text-xs text-muted">
                  <th class="py-2 pr-3 font-medium">{{ t('outing.table.species') }}</th>
                  <th class="w-20 py-2 pr-3 text-right font-medium">{{ t('outing.table.count') }}</th>
                  <th class="hidden py-2 font-medium sm:table-cell">{{ t('outing.table.note') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="s in outing.species" :key="s.species.id" class="border-b border-line/60 align-top">
                  <td class="py-2.5 pr-3">
                    <div class="flex items-center gap-2">
                      <StatusBadge :status="s.species.status" />
                      <NuxtLinkLocale :to="`/species/${s.species.id}`" class="font-medium hover:text-forest-600">{{ speciesName(s.species) }}</NuxtLinkLocale>
                      <span v-if="s.heardOnly" class="rounded bg-paper-2 px-1.5 py-px text-[10px] text-ink-soft">{{ t('outing.heardOnly') }}</span>
                    </div>
                    <p class="mt-0.5 pl-9 text-xs text-muted italic">{{ s.species.scientificName }}</p>
                    <p v-if="s.note" class="mt-1 pl-9 text-xs text-ink-soft sm:hidden">{{ s.note }}</p>
                  </td>
                  <td class="py-2.5 pr-3 text-right tabular-nums">{{ s.count ?? '—' }}</td>
                  <td class="hidden py-2.5 text-ink-soft sm:table-cell">{{ s.note }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="mt-3 text-sm text-muted">{{ t('outing.noSpecies') }}</p>
          </section>

          <section v-if="outing.notes">
            <h2 class="mb-4 text-2xl font-black">{{ t('outing.notes') }}</h2>
            <div class="prose max-w-none"><RichContent :delta="outing.notes" /></div>
          </section>
        </div>

        <aside class="space-y-6">
          <div class="card p-5">
            <div class="flex items-start justify-between gap-3">
              <AuthorLine :author="outing.author" :size="40" />
              <div v-if="auth.canEdit(outing.author.id)" class="flex shrink-0 gap-1">
                <NuxtLinkLocale :to="`/outings/${outing.id}/edit`" class="rounded-full p-2 text-muted hover:bg-paper-2 hover:text-ink" :aria-label="t('common.edit')"><PencilSquareIcon class="size-5" /></NuxtLinkLocale>
                <button type="button" class="rounded-full p-2 text-muted hover:bg-rust-100 hover:text-rust-500" :aria-label="t('common.delete')" @click="remove"><TrashIcon class="size-5" /></button>
              </div>
            </div>
            <NuxtLinkLocale :to="`/users/${outing.author.id}`" class="mt-3 block text-xs font-medium text-forest-600 hover:underline">{{ t('outing.moreBy', { name: authorName(outing.author) }) }}</NuxtLinkLocale>
          </div>

          <!-- With photos, the species list sits beside them; photographed species link to their observation -->
          <section v-if="outing.observations.length" class="card p-5">
            <h2 class="flex items-baseline justify-between gap-2 font-bold">
              {{ t('outing.checklist') }}
              <span class="text-xs font-normal text-muted">{{ t('outing.checklistCounts', { n: outing.species.length, p: photographed }) }}</span>
            </h2>
            <ul class="mt-3 divide-y divide-line text-sm">
              <li v-for="s in outing.species" :key="s.species.id" class="py-2">
                <div class="flex items-center gap-2">
                  <StatusBadge :status="s.species.status" />
                  <NuxtLinkLocale :to="`/species/${s.species.id}`" class="min-w-0 flex-1 truncate font-medium hover:text-forest-600">{{ speciesName(s.species) }}</NuxtLinkLocale>
                  <span v-if="s.count" class="text-xs text-muted tabular-nums">× {{ s.count }}</span>
                  <span v-if="s.heardOnly" class="rounded bg-paper-2 px-1.5 py-px text-[10px] text-ink-soft">{{ t('outing.heardOnly') }}</span>
                  <NuxtLinkLocale v-if="photoOf(s.species.id)" :to="`/gallery/${photoOf(s.species.id)}`" class="rounded p-0.5 text-forest-600 hover:bg-forest-100" :title="t('outing.viewPhoto')" :aria-label="t('outing.viewPhoto')"><CameraIcon class="size-4" /></NuxtLinkLocale>
                </div>
                <p v-if="s.note" class="mt-0.5 pl-9 text-xs text-ink-soft">{{ s.note }}</p>
              </li>
            </ul>
          </section>

          <div class="card overflow-hidden">
            <ClientOnly>
              <StaticPinMap v-if="outing.latitude !== null && outing.longitude !== null" :lat="outing.latitude" :lng="outing.longitude" :zoom="outing.locationPrecision === 'APPROX' ? 8 : 10" class="rounded-none!" />
              <template #fallback><div class="h-56 bg-forest-100" /></template>
            </ClientOnly>
            <p class="flex items-center gap-2 p-4 text-sm"><MapPinIcon class="size-5 shrink-0 text-ochre-500" />{{ outing.locationName }}</p>
          </div>

          <section v-if="outing.latitude !== null && outing.longitude !== null" class="card p-5">
            <ClientOnly><LightPlanner :date="localDay" :lat="outing.latitude" :lng="outing.longitude" compact fixed-date /></ClientOnly>
          </section>

          <NuxtLinkLocale v-if="outing.place" :to="`/places/${outing.place.slug}`" class="flex items-center justify-between gap-3 rounded-xl bg-forest-800 px-5 py-4 text-paper hover:bg-forest-700">
            <span><span class="block text-xs text-paper/70">{{ t('outing.placeLink') }}</span><b>{{ outing.place.name }}</b></span>
            <ArrowRightIcon class="size-5" />
          </NuxtLinkLocale>
        </aside>
      </div>
    </template>
  </div>
</template>
