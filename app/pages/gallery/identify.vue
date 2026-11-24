<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, MapPinIcon, CalendarDaysIcon, ArrowTopRightOnSquareIcon } from '@heroicons/vue/24/outline'
import IdentificationPanel from '~/components/species/IdentificationPanel.vue'
import CaptureLight from '~/components/light/CaptureLight.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import { exifSummary } from '~/utils/exif'
import { sized } from '~/utils/image'
import { localDateTime, zoneAt } from '~/utils/light'

/**
 * Identification mode: a focused, review-style workspace for observations awaiting an ID —
 * dark stage, filmstrip, and an inspector with the field data needed to decide.
 */
definePageMeta({ layout: 'bare' })

const { t, locale } = useI18n()
const { photoApi } = useApi()
const { formatDateTime } = useFormat()
const { state, set } = useRouteQuery({ photo: 0 })

const queue = useInfiniteQuery({
  queryKey: ['photos', 'needs-id', 'review'],
  queryFn: ({ pageParam }) => photoApi.list({ quality: 'NEEDS_ID', page: pageParam, pageSize: 30 }),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined)
})
useServerPrefetch(queue)
const items = computed(() => queue.data.value?.pages.flatMap((p) => p.items) ?? [])
const total = computed(() => queue.data.value?.pages[0]?.total ?? 0)
const currentId = computed(() => state.value.photo || items.value[0]?.id || 0)
const index = computed(() => items.value.findIndex((p) => p.id === currentId.value))

const detail = useQuery({ queryKey: computed(() => ['photo', currentId.value]), queryFn: () => photoApi.get(currentId.value), enabled: computed(() => currentId.value > 0) })
const photo = computed(() => detail.data.value)
const capturedAt = computed(() => {
  const p = photo.value
  if (!p?.takenAt) return ''
  if (p.latitude === null || p.longitude === null) return formatDateTime(p.takenAt)
  const zone = zoneAt(p.latitude, p.longitude, new Date(p.takenAt))
  return `${localDateTime(p.takenAt, zone.timeZone, locale.value)}（${zone.label}）`
})

const go = async (d: number) => {
  const next = items.value[index.value + d]
  if (next) return set({ photo: next.id })
  if (d > 0 && queue.hasNextPage.value) {
    await queue.fetchNextPage()
    const after = items.value[index.value + 1]
    if (after) set({ photo: after.id })
  }
}
const onKey = (e: KeyboardEvent) => {
  if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return
  if (e.key === 'ArrowRight' || e.key === 'j') go(1)
  else if (e.key === 'ArrowLeft' || e.key === 'k') go(-1)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
watch(currentId, async () => {
  await nextTick()
  document.getElementById(`film-${currentId.value}`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
})

usePageSeo(() => ({ title: t('identifyMode.title'), description: t('identifyMode.desc') }))
</script>

<template>
  <div class="flex h-[calc(100dvh-4rem)] flex-col bg-[#121614] text-[#e8e4da]">
    <!-- Top bar -->
    <div class="flex h-12 shrink-0 items-center gap-4 border-b border-white/10 px-4 text-sm">
      <NuxtLinkLocale :to="{ path: '/gallery', query: { view: 'needs-id' } }" class="inline-flex items-center gap-1.5 text-white/70 hover:text-white"><ArrowLeftIcon class="size-4" />{{ t('gallery.title') }}</NuxtLinkLocale>
      <span class="h-4 w-px bg-white/15" />
      <span class="font-medium">{{ t('identifyMode.title') }}</span>
      <span v-if="total" class="text-white/50 tabular-nums">{{ index + 1 }} / {{ total }}</span>
      <span class="ml-auto hidden items-center gap-1.5 text-xs text-white/45 sm:flex">
        <kbd class="rounded border border-white/20 px-1.5 font-mono">←</kbd><kbd class="rounded border border-white/20 px-1.5 font-mono">→</kbd>{{ t('identifyMode.keys') }}
      </span>
    </div>

    <StateBlock v-if="queue.data.value && !items.length" class="m-auto [&_*]:text-white/80" :title="t('identifyMode.empty')" :message="t('identifyMode.emptyHint')" />
    <template v-else>
      <div class="grid min-h-0 flex-1 grid-rows-[minmax(50vh,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-1">
        <!-- Stage -->
        <div class="relative flex min-h-0 items-center justify-center p-4 sm:p-8">
          <img v-if="photo?.images[0]" :key="photo.id" :src="sized(photo.images[0].url, 2000)" :alt="photo.title" class="max-h-full max-w-full animate-fade-in object-contain shadow-2xl" />
          <div v-else class="size-full max-h-[60vh] animate-pulse rounded bg-white/5" />
          <button type="button" class="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-white/5 p-2.5 text-white/70 transition hover:bg-white/15 hover:text-white disabled:opacity-20" :disabled="index <= 0" :aria-label="t('photo.prev')" @click="go(-1)"><ChevronLeftIcon class="size-6" /></button>
          <button type="button" class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-white/5 p-2.5 text-white/70 transition hover:bg-white/15 hover:text-white disabled:opacity-20" :disabled="index >= total - 1" :aria-label="t('photo.next')" @click="go(1)"><ChevronRightIcon class="size-6" /></button>
          <div v-if="photo && photo.images.length > 1" class="absolute bottom-4 left-4 flex gap-1.5">
            <img v-for="img in photo.images.slice(1, 6)" :key="img.id" :src="sized(img.url, 120)" alt="" class="size-12 rounded object-cover opacity-80 ring-1 ring-white/20" />
          </div>
        </div>

        <!-- Inspector -->
        <aside class="min-h-0 overflow-y-auto bg-paper text-ink lg:border-l lg:border-white/10">
          <div v-if="photo" class="space-y-5 p-5">
            <section>
              <h1 class="text-xl font-bold">{{ photo.title }}</h1>
              <p class="mt-1.5 line-clamp-4 text-sm leading-relaxed text-ink-soft">{{ photo.description }}</p>
              <ul class="mt-3 space-y-1.5 text-sm">
                <li class="flex gap-2"><MapPinIcon class="mt-0.5 size-4 shrink-0 text-ochre-500" />{{ photo.locationName }}</li>
                <li v-if="capturedAt" class="flex gap-2"><CalendarDaysIcon class="mt-0.5 size-4 shrink-0 text-forest-500" />{{ capturedAt }}</li>
              </ul>
            </section>
            <ClientOnly>
              <CaptureLight v-if="photo.takenAt && photo.latitude !== null && photo.longitude !== null" :taken-at="photo.takenAt" :lat="photo.latitude" :lng="photo.longitude" />
            </ClientOnly>
            <p v-if="photo.exif" class="rounded-lg bg-[#14191a] px-3 py-2 font-mono text-xs text-[#f3d27a]">{{ [photo.exif.lens, exifSummary(photo.exif)].filter(Boolean).join(' · ') }}</p>
            <IdentificationPanel :key="photo.id" :photo="photo" />
            <NuxtLinkLocale :to="`/gallery/${photo.id}`" class="inline-flex items-center gap-1 text-xs text-forest-600 hover:underline">{{ t('identifyMode.openPhoto') }} <ArrowTopRightOnSquareIcon class="size-3.5" /></NuxtLinkLocale>
          </div>
          <div v-else class="space-y-3 p-5"><div v-for="i in 4" :key="i" class="h-16 animate-pulse rounded-lg bg-paper-2" /></div>
        </aside>
      </div>

      <!-- Filmstrip -->
      <ol class="scrollbar-none flex h-24 shrink-0 items-center gap-2 overflow-x-auto border-t border-white/10 bg-black/30 px-4">
        <li v-for="p in items" :id="`film-${p.id}`" :key="p.id" class="shrink-0">
          <button
            type="button"
            class="block overflow-hidden rounded transition"
            :class="p.id === currentId ? 'opacity-100 ring-2 ring-ochre-400 ring-offset-2 ring-offset-[#121614]' : 'opacity-50 hover:opacity-90'"
            :aria-label="p.title"
            :aria-current="p.id === currentId ? 'true' : undefined"
            @click="set({ photo: p.id })"
          >
            <img v-if="p.cover" :src="sized(p.cover.url, 160)" alt="" class="h-16 w-24 object-cover" loading="lazy" />
          </button>
        </li>
        <li v-if="queue.hasNextPage.value" class="shrink-0">
          <button type="button" class="h-16 rounded px-3 text-xs text-white/60 ring-1 ring-white/15 hover:text-white" @click="queue.fetchNextPage()">{{ t('common.loadMore') }}</button>
        </li>
      </ol>
    </template>
  </div>
</template>
