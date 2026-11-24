<script setup lang="ts">
import { computed } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { ArrowRightIcon, CameraIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import SearchBox from '~/components/ui/SearchBox.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'

/**
 * The photo wall: for looking at photographs. Only latest / popular and a search; working views
 * (awaiting identification, critique requests) live in the community. Equipment and place filters
 * still apply when arriving from an EXIF panel or a place page (?gear= / ?lens= / ?camera= / ?place=).
 */
const { t } = useI18n()
const { timeUntil } = useFormat()
const { photoApi, gearApi, challengeApi, placeApi } = useApi()
const route = useRoute()

// Earlier links to the working views go to their community sections.
if (route.query.view === 'needs-id' || route.query.quality === 'NEEDS_ID')
  await navigateTo(useLocalePath()('/community/identify'), { redirectCode: 301 })
if (route.query.view === 'critique')
  await navigateTo(useLocalePath()('/community/critique'), { redirectCode: 301 })

const { state, set } = useRouteQuery({
  q: '',
  view: 'latest',
  gear: '',
  lens: '',
  camera: '',
  place: ''
})
const SORTS = ['latest', 'popular'] as const
const sort = computed(() => (state.value.view === 'popular' ? 'popular' : 'latest'))

const query = useInfiniteQuery({
  queryKey: computed(() => ['photos', 'wall', state.value]),
  queryFn: ({ pageParam }) =>
    photoApi.list({
      q: state.value.q,
      sort: sort.value,
      gear: state.value.gear || undefined,
      place: state.value.place || undefined,
      lens: state.value.lens || undefined,
      camera: state.value.camera || undefined,
      page: pageParam,
      pageSize: 18
    }),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined)
})
const items = computed(() => query.data.value?.pages.flatMap((p) => p.items) ?? [])
const total = computed(() => query.data.value?.pages[0]?.total ?? 0)
const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })

// Names for the filter chips (equipment from the gear catalogue, place from the place list).
const gear = useQuery({
  queryKey: computed(() => ['gear', 'item', state.value.gear]),
  queryFn: () => gearApi.get(state.value.gear),
  enabled: computed(() => !!state.value.gear),
  staleTime: 10 * 60_000
})
const places = useQuery({
  queryKey: ['places', 'all'],
  queryFn: () => placeApi.list(),
  staleTime: 5 * 60_000,
  enabled: computed(() => !!state.value.place)
})
useServerPrefetch(
  query,
  ...(state.value.gear ? [gear] : []),
  ...(state.value.place ? [places] : [])
)
const placeName = computed(
  () => places.data.value?.find((p) => p.slug === state.value.place)?.name ?? state.value.place
)
const equipmentName = computed(() =>
  state.value.gear
    ? (gear.data.value?.name ?? state.value.gear)
    : state.value.lens || state.value.camera
)
const equipmentIsLens = computed(() =>
  state.value.gear ? gear.data.value?.type !== 'CAMERA' : !!state.value.lens
)
const filtered = computed(() => !!(state.value.q || equipmentName.value || state.value.place))
const NO_FILTERS = { q: '', place: '', gear: '', lens: '', camera: '' }

// The running challenge, as one quiet line above the photos.
const challenges = useQuery({
  queryKey: ['challenges'],
  queryFn: challengeApi.list,
  staleTime: 5 * 60_000,
  enabled: import.meta.client
})
const current = computed(
  () =>
    challenges.data.value?.find((c) => c.phase === 'open') ??
    challenges.data.value?.find((c) => c.phase === 'voting')
)

usePageSeo(() => ({ title: t('gallery.title'), description: t('gallery.desc') }))
</script>

<template>
  <div>
    <header class="container-page pt-12 pb-6 sm:pt-16">
      <div class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 class="font-serif text-4xl font-black tracking-tight sm:text-5xl">
            {{ t('gallery.title') }}
          </h1>
          <p class="mt-3 max-w-xl text-ink-soft">{{ t('gallery.wallDesc') }}</p>
        </div>
        <NuxtLinkLocale to="/gallery/new" class="btn btn-primary self-start sm:self-auto"
          ><CameraIcon class="size-4" /> {{ t('gallery.share') }}</NuxtLinkLocale
        >
      </div>

      <div class="mt-10 flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-center">
        <div class="flex items-center gap-6 text-sm" role="tablist">
          <button
            v-for="s in SORTS"
            :key="s"
            type="button"
            role="tab"
            :aria-selected="sort === s"
            class="font-medium tracking-wide transition-colors"
            :class="sort === s ? 'text-ink' : 'text-muted hover:text-ink'"
            @click="set({ view: s })"
          >
            {{ t(`gallery.views.${s}`) }}
          </button>
        </div>
        <NuxtLinkLocale
          v-if="current"
          :to="`/gallery/challenges/${current.slug}`"
          class="group inline-flex min-w-0 items-center gap-1.5 text-sm text-muted hover:text-ink sm:ml-6"
        >
          <span class="shrink-0 text-ochre-600">{{
            t(`gallery.challengeBanner.${current.phase}`)
          }}</span>
          <span class="truncate font-medium text-ink group-hover:underline">{{
            current.title
          }}</span>
          <span class="hidden shrink-0 sm:inline"
            >·
            {{
              timeUntil(current.phase === 'open' ? current.submitEndsAt : current.voteEndsAt)
            }}</span
          >
          <ArrowRightIcon class="size-3.5 shrink-0" />
        </NuxtLinkLocale>
        <SearchBox
          v-model="q"
          :placeholder="t('gallery.searchPlaceholder')"
          class="w-full sm:ml-auto sm:w-64"
        />
      </div>

      <div
        v-if="state.place || equipmentName"
        class="mt-4 flex flex-wrap items-center gap-2 text-sm"
      >
        <span
          v-if="state.place"
          class="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-1.5 pl-3 ring-1 ring-line"
        >
          <span class="text-muted">{{ t('gallery.atPlace') }}</span>
          <NuxtLinkLocale
            :to="`/places/${state.place}`"
            class="font-medium hover:text-forest-600"
            >{{ placeName }}</NuxtLinkLocale
          >
          <button
            type="button"
            class="rounded-full p-0.5 text-muted hover:bg-paper-2 hover:text-ink"
            :aria-label="t('common.clear')"
            @click="set({ place: '' })"
          >
            <XMarkIcon class="size-4" />
          </button>
        </span>
        <span
          v-if="equipmentName"
          class="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-1.5 pl-3 ring-1 ring-line"
        >
          <span class="text-muted">{{
            equipmentIsLens ? t('gallery.shotWithLens') : t('gallery.shotWithBody')
          }}</span>
          <span class="font-medium">{{ equipmentName }}</span>
          <button
            type="button"
            class="rounded-full p-0.5 text-muted hover:bg-paper-2 hover:text-ink"
            :aria-label="t('common.clear')"
            @click="set({ gear: '', lens: '', camera: '' })"
          >
            <XMarkIcon class="size-4" />
          </button>
        </span>
        <span v-if="!query.isLoading.value" class="text-muted">{{
          t('gallery.count', { n: total })
        }}</span>
      </div>
    </header>

    <div class="container-page pb-16">
      <StateBlock
        v-if="query.isError.value"
        kind="error"
        :title="t('gallery.loadFailed')"
        @retry="query.refetch()"
      />
      <div v-else-if="query.isLoading.value" class="columns-1 gap-6 sm:columns-2 lg:columns-3">
        <div
          v-for="i in 6"
          :key="i"
          class="mb-6 animate-pulse rounded-sm bg-paper-2"
          :style="{ height: `${220 + ((i * 67) % 180)}px` }"
        />
      </div>
      <StateBlock
        v-else-if="!items.length"
        :title="filtered ? t('gallery.noMatch') : t('gallery.emptyViews.latest')"
        :message="filtered ? t('gallery.noMatchHint') : ''"
      >
        <button v-if="filtered" type="button" class="btn btn-outline" @click="set(NO_FILTERS)">
          {{ t('common.clearFilters') }}
        </button>
      </StateBlock>
      <template v-else>
        <div class="columns-1 gap-6 sm:columns-2 lg:columns-3 [&>*]:mb-6 [&>*]:break-inside-avoid">
          <PhotoCard v-for="p in items" :key="p.id" :photo="p" variant="wall" />
        </div>
        <div v-if="query.hasNextPage.value" class="mt-12 text-center">
          <button
            type="button"
            class="btn btn-outline"
            :disabled="query.isFetchingNextPage.value"
            @click="query.fetchNextPage()"
          >
            {{ query.isFetchingNextPage.value ? t('common.loading') : t('common.loadMore') }}
          </button>
        </div>
      </template>
    </div>
  </div>
</template>
