<script setup lang="ts">
import Translatable from '~/components/content/Translatable.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ArrowLeftIcon, ChevronLeftIcon, ChevronRightIcon, EyeIcon, MapPinIcon, PencilSquareIcon, TrashIcon,
  ArrowsPointingOutIcon, XMarkIcon, CalendarDaysIcon, EyeSlashIcon, ShieldCheckIcon, MagnifyingGlassPlusIcon, MapIcon, ArrowRightIcon, HomeModernIcon, BookOpenIcon
} from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import AuthorLine from '~/components/content/AuthorLine.vue'
import LikeButton from '~/components/content/LikeButton.vue'
import BookmarkButton from '~/components/content/BookmarkButton.vue'
import ContentMenu from '~/components/content/ContentMenu.vue'
import CommentSection from '~/components/content/CommentSection.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import StaticPinMap from '~/components/map/StaticPinMap.vue'
import SpeciesChip from '~/components/species/SpeciesChip.vue'
import IdentificationPanel from '~/components/species/IdentificationPanel.vue'
import ExifHud from '~/components/photo/ExifHud.vue'
import CritiqueSection from '~/components/photo/CritiqueSection.vue'
import CaptureLight from '~/components/light/CaptureLight.vue'
import SourceCredit from '~/components/photo/SourceCredit.vue'
import { sized, srcset } from '~/utils/image'
import { localDateTime, zoneAt } from '~/utils/light'

const id = useRouteId()
const { t, locale } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const localePath = useLocalePath()
const { photoApi } = useApi()
const { formatDate, formatDateTime, speciesName, authorName } = useFormat()
const back = useBack('/gallery')
/** Capture time in local time where the photo was taken (when the place is known). */
const takenAtText = computed(() => {
  const p = query.data.value
  if (!p?.takenAt) return ''
  if (p.latitude === null || p.longitude === null) return t('photo.takenAt', { date: formatDateTime(p.takenAt) })
  const zone = zoneAt(p.latitude, p.longitude, new Date(p.takenAt))
  return t('photo.takenAtLocal', { date: localDateTime(p.takenAt, zone.timeZone, locale.value), zone: zone.label })
})

const query = useQuery({ queryKey: computed(() => ['photo', id.value]), queryFn: () => photoApi.get(id.value) })
useServerPrefetch(query)
const photo = computed(() => query.data.value)
const notFound = computed(() => query.error.value instanceof ApiError && query.error.value.status === 404)
useRecordView('photos', id)

// More by the same member; for imported records (one shared account) more from the same place.
const moreAtPlace = computed(() => (photo.value?.sourceName ? (photo.value.place ?? null) : null))
const more = useQuery({
  queryKey: computed(() => (moreAtPlace.value ? ['photos', 'at-place', moreAtPlace.value.slug] : ['photos', 'by-author', photo.value?.author.id])),
  queryFn: () => (moreAtPlace.value ? photoApi.list({ place: moreAtPlace.value.slug, pageSize: 5 }) : photoApi.list({ authorId: photo.value!.author.id, pageSize: 5 })),
  enabled: computed(() => import.meta.client && !!photo.value && (!photo.value.sourceName || !!photo.value.place))
})
const moreItems = computed(() => (more.data.value?.items ?? []).filter((p) => p.id !== id.value).slice(0, 4))

const index = ref(0)
watch(id, () => (index.value = 0))
const images = computed(() => photo.value?.images ?? [])
const current = computed(() => images.value[index.value])
const go = (d: number) => {
  const n = images.value.length
  if (n) index.value = (index.value + d + n) % n
}
const lightbox = ref(false)
// Lightbox zoom: click to inspect at 2.5× around the cursor (for checking focus / feather detail).
const zoom = ref(false)
const origin = ref('50% 50%')
const toggleZoom = (e: MouseEvent) => {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  origin.value = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`
  zoom.value = !zoom.value
}
const panZoom = (e: MouseEvent) => {
  if (!zoom.value) return
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  origin.value = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`
}
watch(lightbox, (open) => !open && (zoom.value = false))
watch(index, () => (zoom.value = false))
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'ArrowRight') go(1)
  else if (e.key === 'ArrowLeft') go(-1)
  else if (e.key === 'Escape') lightbox.value = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const remove = async () => {
  const ok = await ui.confirm({ title: t('photo.deleteTitle'), message: t('photo.deleteMessage'), confirmText: t('common.delete'), danger: true })
  if (!ok) return
  try {
    await photoApi.remove(id.value)
    qc.invalidateQueries({ queryKey: ['photos'] })
    ui.toast(t('photo.deleted'))
    navigateTo(localePath('/gallery'), { replace: true })
  } catch (err) {
    ui.toastError(err)
  }
}

usePageSeo(() => ({
  title: photo.value ? (photo.value.species ? `${photo.value.title} · ${speciesName(photo.value.species)}` : photo.value.title) : null,
  description: photo.value?.description.slice(0, 150),
  image: photo.value?.images[0]?.url ? sized(photo.value.images[0].url, 1200) : null,
  type: 'article'
}))
</script>

<template>
  <div class="container-page py-8">
    <StateBlock v-if="notFound" :title="t('photo.notFound')" :message="t('photo.notFoundHint')">
      <NuxtLinkLocale to="/gallery" class="btn btn-primary">{{ t('photo.backToGallery') }}</NuxtLinkLocale>
    </StateBlock>
    <StateBlock v-else-if="query.isError.value" kind="error" :title="t('photo.loadFailed')" @retry="query.refetch()" />
    <div v-else-if="!photo" class="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div class="aspect-[4/3] animate-pulse rounded-2xl bg-paper-2" />
      <div class="h-96 animate-pulse rounded-2xl bg-paper-2" />
    </div>

    <template v-else>
      <button type="button" class="btn btn-ghost btn-sm mb-4 -ml-3" @click="back"><ArrowLeftIcon class="size-4" /> {{ t('common.back') }}</button>

      <!-- Main column: photo, then the conversation about it. Sidebar spans both rows on
           desktop; on phones the order is photo → details → conversation. -->
      <div class="grid gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_1fr]">
        <div class="min-w-0 lg:col-start-1 lg:row-start-1">
          <div class="group relative overflow-hidden rounded-2xl bg-forest-950">
            <img
              v-if="current"
              :key="current.id"
              :src="sized(current.url, 1600)"
              :srcset="srcset(current.url)"
              sizes="(min-width: 1024px) 60vw, 100vw"
              :alt="photo.species ? `${speciesName(photo.species)} — ${photo.title}` : photo.title"
              class="mx-auto max-h-[78vh] w-full animate-fade-in object-contain"
            />
            <button type="button" class="absolute top-3 right-3 rounded-full bg-black/40 p-2 text-white opacity-0 transition group-hover:opacity-100 focus:opacity-100" :aria-label="t('photo.fullscreen')" @click="lightbox = true">
              <ArrowsPointingOutIcon class="size-5" />
            </button>
            <template v-if="images.length > 1">
              <button type="button" class="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60" :aria-label="t('photo.prev')" @click="go(-1)"><ChevronLeftIcon class="size-6" /></button>
              <button type="button" class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60" :aria-label="t('photo.next')" @click="go(1)"><ChevronRightIcon class="size-6" /></button>
              <span class="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs text-white">{{ index + 1 }} / {{ images.length }}</span>
            </template>
          </div>
          <SourceCredit :photo="photo" class="mt-2.5" />
          <div v-if="images.length > 1" class="scrollbar-none mt-3 flex gap-2 overflow-x-auto">
            <button v-for="(img, i) in images" :key="img.id" type="button" class="shrink-0 overflow-hidden rounded-lg ring-2 transition" :class="i === index ? 'ring-ochre-500' : 'opacity-60 ring-transparent hover:opacity-100'" :aria-label="t('photo.nth', { n: i + 1 })" @click="index = i">
              <img :src="sized(img.url, 200)" alt="" class="size-16 object-cover" />
            </button>
          </div>
        </div>

        <aside class="space-y-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div class="card p-6">
            <div class="flex items-start justify-between gap-3">
              <AuthorLine :author="photo.author" :date="photo.createdAt" :edited="photo.edited" :size="44" />
              <div class="flex shrink-0 gap-1">
                <template v-if="auth.canEdit(photo.author.id)">
                  <NuxtLinkLocale :to="`/gallery/${photo.id}/edit`" class="rounded-full p-2 text-muted hover:bg-paper-2 hover:text-ink" :aria-label="t('common.edit')"><PencilSquareIcon class="size-5" /></NuxtLinkLocale>
                  <button type="button" class="rounded-full p-2 text-muted hover:bg-rust-100 hover:text-rust-500" :aria-label="t('common.delete')" @click="remove"><TrashIcon class="size-5" /></button>
                </template>
                <ContentMenu v-else target-type="photo" :target-id="photo.id" :author="photo.author" />
              </div>
            </div>
            <SpeciesChip v-if="photo.species" :species="photo.species" class="mt-5" />
            <h1 class="text-2xl font-black" :class="photo.species ? 'mt-3' : 'mt-5'">{{ photo.title }}</h1>
            <Translatable v-slot="{ out }" :texts="[photo.description]">
              <p class="mt-3 leading-relaxed whitespace-pre-line text-ink-soft">{{ out[0] }}</p>
            </Translatable>
            <p v-if="photo.captive" class="mt-4 flex gap-2 rounded-xl bg-paper-2 px-4 py-2.5 text-sm text-ink-soft">
              <HomeModernIcon class="size-5 shrink-0 text-ochre-600" />
              <span><b class="text-ink">{{ t('photo.captive') }}</b> · {{ t('photo.captiveHint') }}</span>
            </p>
            <div class="mt-6 flex flex-wrap items-center gap-2">
              <LikeButton :id="photo.id" kind="photos" :liked="photo.likedByMe" :count="photo.likeCount" />
              <BookmarkButton :id="photo.id" kind="photos" :saved="photo.bookmarkedByMe" compact />
              <span class="ml-auto inline-flex items-center gap-1 text-sm text-muted"><EyeIcon class="size-4" /> {{ photo.viewCount }}</span>
            </div>
          </div>

          <IdentificationPanel id="identify" :photo="photo" class="scroll-mt-24" />

          <div v-if="photo.takenAt || photo.exif || photo.outing || photo.trip" class="card space-y-4 p-5 text-sm">
            <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('photo.fieldData') }}</h2>
            <p v-if="photo.takenAt" class="flex items-center gap-2.5"><CalendarDaysIcon class="size-5 shrink-0 text-forest-500" /> {{ takenAtText }}</p>
            <ClientOnly>
              <CaptureLight v-if="photo.takenAt && photo.latitude !== null && photo.longitude !== null" :taken-at="photo.takenAt" :lat="photo.latitude" :lng="photo.longitude" />
            </ClientOnly>
            <ExifHud v-if="photo.exif" :exif="photo.exif" :camera="photo.camera" :lens="photo.lens" />
            <NuxtLinkLocale v-if="photo.outing" :to="`/outings/${photo.outing.id}`" class="flex items-center gap-2 rounded-lg bg-paper-2 px-3 py-2 text-ink hover:bg-paper-2/70">
              <BookOpenIcon class="size-4 shrink-0 text-forest-600" /><span class="truncate">{{ t('photo.fromOuting', { title: photo.outing.title }) }}</span>
            </NuxtLinkLocale>
            <NuxtLinkLocale v-if="photo.trip" :to="`/trips/${photo.trip.id}`" class="flex items-center gap-2 rounded-lg bg-forest-100/60 px-3 py-2 text-forest-800 hover:bg-forest-100">
              <MapIcon class="size-4 shrink-0" /><span class="truncate">{{ t('photo.fromTrip', { title: photo.trip.title }) }}</span>
            </NuxtLinkLocale>
          </div>

          <div class="card overflow-hidden">
            <ClientOnly>
              <StaticPinMap v-if="photo.latitude !== null && photo.longitude !== null" :lat="photo.latitude" :lng="photo.longitude" :zoom="photo.locationPrecision === 'APPROX' ? 8 : 6" class="rounded-none!" />
              <template #fallback><div class="h-56 bg-forest-100" /></template>
            </ClientOnly>
            <div v-if="photo.latitude === null" class="grid h-32 place-items-center bg-paper-2 text-sm text-muted">
              <span class="flex items-center gap-2"><EyeSlashIcon class="size-5" /> {{ t('photo.hiddenLocation') }}</span>
            </div>
            <NuxtLinkLocale v-if="photo.place" :to="`/places/${photo.place.slug}`" class="flex items-center gap-2 border-b border-line bg-forest-100/50 px-4 py-3 text-sm hover:bg-forest-100">
              <MapIcon class="size-5 shrink-0 text-forest-600" />
              <span class="min-w-0 flex-1"><span class="block text-[11px] text-muted">{{ t('photo.place') }}</span><b class="block truncate">{{ photo.place.name }}</b></span>
              <ArrowRightIcon class="size-4 shrink-0 text-forest-600" />
            </NuxtLinkLocale>
            <div class="flex items-center gap-2 p-4 text-sm">
              <MapPinIcon class="size-5 shrink-0 text-ochre-500" />
              <span v-if="photo.place && photo.place.name === photo.locationName && photo.latitude !== null" class="flex-1 font-mono text-xs text-muted">{{ photo.latitude.toFixed(4) }}, {{ photo.longitude!.toFixed(4) }}</span>
              <span v-else class="flex-1">{{ photo.locationName }}</span>
              <NuxtLinkLocale v-if="photo.locationPrecision !== 'HIDDEN' && photo.latitude !== null" :to="{ path: '/explore', query: { at: `${photo.latitude.toFixed(3)},${photo.longitude!.toFixed(3)}` } }" class="text-xs font-medium text-forest-600 hover:underline">{{ t('photo.exploreOnMap') }}</NuxtLinkLocale>
            </div>
            <p v-if="photo.locationPrecision === 'APPROX'" class="flex items-center gap-2 border-t border-line px-4 py-2.5 text-xs text-muted">
              <ShieldCheckIcon class="size-4 shrink-0 text-forest-500" />
              {{ auth.canEdit(photo.author.id) ? t('photo.fuzzedOwner') : t('photo.fuzzedViewer') }}
            </p>
          </div>
          <p class="text-center text-xs text-muted">{{ t('photo.publishedOn', { date: formatDate(photo.createdAt) }) }}</p>

          <section v-if="moreItems.length" class="pt-4">
            <h2 class="mb-4 text-base font-bold">{{ moreAtPlace ? t('photo.moreAt', { name: moreAtPlace.name }) : t('photo.moreBy', { name: authorName(photo.author) }) }}</h2>
            <div class="grid grid-cols-2 gap-3"><PhotoCard v-for="p in moreItems" :key="p.id" :photo="p" /></div>
          </section>
        </aside>

        <div class="min-w-0 space-y-12 lg:col-start-1 lg:row-start-2">
          <CritiqueSection :photo="photo" />
          <CommentSection :id="photo.id" kind="photos" />
        </div>
      </div>

      <Teleport to="body">
        <Transition name="fade">
          <div v-if="lightbox && current" class="fixed inset-0 z-[80] flex flex-col bg-black/95" role="dialog" aria-modal="true" @click.self="lightbox = false">
            <div class="flex items-center justify-between gap-4 px-4 py-3 text-sm text-white/80">
              <span class="truncate">{{ photo.title }}<template v-if="images.length > 1"> · {{ index + 1 }} / {{ images.length }}</template></span>
              <span class="hidden items-center gap-1.5 text-xs text-white/50 sm:flex"><MagnifyingGlassPlusIcon class="size-4" />{{ t('photo.zoomHint') }}</span>
              <button type="button" class="rounded-full p-2 hover:bg-white/10" :aria-label="t('common.close')" @click="lightbox = false"><XMarkIcon class="size-6" /></button>
            </div>
            <div class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" @click.self="lightbox = false">
              <img
                :src="sized(current.url, 2400)"
                :alt="photo.title"
                class="max-h-full max-w-full object-contain transition-transform duration-200"
                :class="zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'"
                :style="{ transform: zoom ? 'scale(2.5)' : 'none', transformOrigin: origin }"
                @click="toggleZoom"
                @mousemove="panZoom"
              />
              <template v-if="images.length > 1">
                <button type="button" class="absolute top-1/2 left-4 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" :aria-label="t('photo.prev')" @click="go(-1)"><ChevronLeftIcon class="size-6" /></button>
                <button type="button" class="absolute top-1/2 right-4 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" :aria-label="t('photo.next')" @click="go(1)"><ChevronRightIcon class="size-6" /></button>
              </template>
            </div>
            <SourceCredit :photo="photo" variant="dark" class="justify-center px-4 pt-3" />
            <p v-if="photo.exif" class="px-4 py-3 text-center font-mono text-xs text-white/60">{{ [photo.exif.camera, photo.exif.lens, photo.exif.focalLength, photo.exif.aperture, photo.exif.shutterSpeed, photo.exif.iso ? `ISO ${photo.exif.iso}` : null].filter(Boolean).join('  ·  ') }}</p>
          </div>
        </Transition>
      </Teleport>
    </template>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
