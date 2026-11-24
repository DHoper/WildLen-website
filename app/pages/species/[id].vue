<script setup lang="ts">
import { computed } from 'vue'
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { ArrowRightIcon, CameraIcon, ShieldExclamationIcon } from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import StatusBadge from '~/components/species/StatusBadge.vue'
import SimilarSpecies from '~/components/species/SimilarSpecies.vue'
import ShootingGuide from '~/components/species/ShootingGuide.vue'
import DistributionMap from '~/components/species/DistributionMap.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import OutingCard from '~/components/outing/OutingCard.vue'
import { sized } from '~/utils/image'

const id = useRouteId()
const { t, locale } = useI18n()
const { speciesName, formatDate } = useFormat()
const { speciesApi, photoApi } = useApi()

const query = useQuery({
  queryKey: computed(() => ['species', id.value]),
  queryFn: () => speciesApi.get(id.value)
})
const photos = useInfiniteQuery({
  queryKey: computed(() => ['photos', 'species', id.value]),
  queryFn: ({ pageParam }) => photoApi.list({ speciesId: id.value, page: pageParam, pageSize: 12 }),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined)
})
// The map is drawn in the browser only, so its data is not fetched during SSR.
const distribution = useQuery({
  queryKey: computed(() => ['species', id.value, 'distribution']),
  queryFn: () => speciesApi.distribution(id.value)
})
useServerPrefetch(query, photos)

const species = computed(() => query.data.value)
const notFound = computed(
  () => query.error.value instanceof ApiError && query.error.value.status === 404
)
const items = computed(() => photos.data.value?.pages.flatMap((p) => p.items) ?? [])
const description = computed(() => {
  const s = species.value
  return locale.value === 'en' ? (s?.descriptionEn ?? s?.description) : s?.description
})
const secondaryName = computed(() => {
  const s = species.value
  if (!s) return ''
  // Chinese UI shows the English name as a helpful secondary label; the English UI doesn't need the Chinese one.
  return locale.value === 'en' ? '' : s.englishName
})
const similar = computed(() => species.value?.similar ?? [])
const hasId = computed(() => !!species.value?.identification || similar.value.length > 0)
const mapData = computed(() => {
  const d = distribution.data.value
  if (!d) return null
  return (d.mode === 'points' ? d.points.length : d.cells.length) ? d : null
})
const articles = computed(() => species.value?.related?.articles ?? [])
const outings = computed(() => species.value?.related?.outings ?? [])
const family = computed(() => species.value?.taxonomy?.family ?? null)
const order = computed(() => species.value?.taxonomy?.order ?? null)

usePageSeo(() => ({
  title: species.value ? `${speciesName(species.value)} (${species.value.scientificName})` : null,
  description: description.value,
  image: species.value?.coverUrl
}))
</script>

<template>
  <div>
    <StateBlock v-if="notFound" class="pt-24" :title="t('species.notFound')">
      <NuxtLinkLocale to="/species" class="btn btn-primary">{{ t('species.back') }}</NuxtLinkLocale>
    </StateBlock>
    <StateBlock
      v-else-if="query.isError.value"
      class="pt-24"
      kind="error"
      :title="t('photo.loadFailed')"
      @retry="query.refetch()"
    />
    <div v-else-if="!species" class="h-96 animate-pulse bg-paper-2" />

    <template v-else>
      <section class="relative overflow-hidden bg-forest-900 text-paper">
        <img
          v-if="species.coverUrl"
          :src="sized(species.coverUrl, 1800)"
          alt=""
          class="absolute inset-0 size-full object-cover opacity-40"
        />
        <div
          class="absolute inset-0 bg-gradient-to-r from-forest-950/90 via-forest-950/60 to-transparent"
        />
        <div class="container-page relative py-12 sm:py-16">
          <nav
            class="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-white/70"
            :aria-label="t('species.taxonomy.breadcrumb')"
          >
            <NuxtLinkLocale to="/species" class="hover:text-white">{{
              t('species.back')
            }}</NuxtLinkLocale>
            <span aria-hidden="true">/</span>
            <NuxtLinkLocale
              :to="{ path: '/species', query: { group: species.group } }"
              class="hover:text-white"
              >{{ t(`species.groups.${species.group}`) }}</NuxtLinkLocale
            >
            <template v-if="order">
              <span aria-hidden="true">/</span>
              <span :title="order.scientificName">{{ order.name }}</span>
            </template>
            <template v-if="family">
              <span aria-hidden="true">/</span>
              <NuxtLinkLocale
                :to="{ path: '/species', query: { family: family.scientificName } }"
                class="hover:text-white"
                :title="family.scientificName"
                >{{ family.name }}</NuxtLinkLocale
              >
            </template>
          </nav>
          <div class="flex flex-wrap items-center gap-2">
            <StatusBadge :status="species.status" full />
            <span
              v-if="species.sensitive"
              class="inline-flex items-center gap-1 rounded-full bg-ochre-500 px-2.5 py-0.5 text-xs"
              ><ShieldExclamationIcon class="size-3.5" />{{ t('species.picker.sensitive') }}</span
            >
          </div>
          <h1 class="mt-4 text-4xl font-black sm:text-6xl">{{ speciesName(species) }}</h1>
          <p class="mt-2 font-display text-xl text-white/80 italic sm:text-2xl">
            {{ species.scientificName
            }}<span v-if="secondaryName" class="not-italic"> · {{ secondaryName }}</span>
          </p>
          <p v-if="description" class="mt-6 max-w-2xl leading-relaxed text-forest-100">
            {{ description }}
          </p>
          <dl class="mt-8 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dd class="text-2xl font-bold tabular-nums">{{ species.stats.photoCount }}</dd>
              <dt class="text-xs text-white/70">{{ t('species.recordsLabel') }}</dt>
            </div>
            <div>
              <dd class="text-2xl font-bold tabular-nums">{{ species.stats.observerCount }}</dd>
              <dt class="text-xs text-white/70">{{ t('species.observers') }}</dt>
            </div>
            <div v-if="species.stats.lastSeenAt">
              <dd class="text-2xl font-bold">{{ formatDate(species.stats.lastSeenAt) }}</dd>
              <dt class="text-xs text-white/70">{{ t('species.lastSeenLabel') }}</dt>
            </div>
          </dl>
        </div>
      </section>

      <div class="container-page grid gap-x-10 gap-y-12 py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="min-w-0 space-y-14">
          <div
            v-if="species.sensitive"
            class="flex gap-3 rounded-2xl border border-ochre-300 bg-ochre-100/60 p-4 text-sm text-ochre-700"
          >
            <ShieldExclamationIcon class="size-5 shrink-0" />
            <p
              v-html="
                t('species.sensitiveNotice', { status: t(`species.status.${species.status}`) })
              "
            />
          </div>

          <section v-if="hasId">
            <h2 class="text-2xl font-black">{{ t('species.id.title') }}</h2>
            <p v-if="similar.length" class="mt-1 mb-6 text-sm text-muted">
              {{ t('species.id.compareHint') }}
            </p>
            <SimilarSpecies v-if="similar.length" :self="species" :similar="similar" />
            <p v-else class="card mt-5 p-5 leading-relaxed text-ink-soft">
              {{ species.identification }}
            </p>
          </section>

          <ShootingGuide :species="species" />

          <section>
            <div class="mb-6 flex items-end justify-between gap-3">
              <h2 class="text-2xl font-black">{{ t('species.community') }}</h2>
              <NuxtLinkLocale to="/gallery/new" class="btn btn-outline btn-sm shrink-0"
                ><CameraIcon class="size-4" /> {{ t('species.iSawIt') }}</NuxtLinkLocale
              >
            </div>
            <StateBlock
              v-if="!photos.isPending.value && !items.length"
              :title="t('species.noRecords')"
              :message="t('species.noRecordsHint')"
            />
            <div v-else class="columns-2 gap-4 md:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid">
              <PhotoCard v-for="p in items" :key="p.id" :photo="p" />
            </div>
            <div v-if="photos.hasNextPage.value" class="mt-8 text-center">
              <button
                type="button"
                class="btn btn-outline"
                :disabled="photos.isFetchingNextPage.value"
                @click="photos.fetchNextPage()"
              >
                {{ t('common.loadMore') }}
              </button>
            </div>
          </section>

          <section v-if="outings.length">
            <h2 class="mb-5 text-2xl font-black">{{ t('species.related.outings') }}</h2>
            <div class="grid gap-4 sm:grid-cols-2">
              <OutingCard v-for="o in outings" :key="o.id" :outing="o" />
            </div>
          </section>
        </div>

        <!-- On phones the map comes first and the rest of the side column after the main column. -->
        <aside class="contents lg:block lg:space-y-5">
          <div v-if="mapData" class="card order-first p-4 lg:order-none">
            <h2 class="mb-3 px-1 text-xs font-semibold tracking-wider text-muted uppercase">
              {{ t('species.map.title') }}
            </h2>
            <ClientOnly>
              <DistributionMap :data="mapData" />
              <template #fallback
                ><div class="h-60 animate-pulse rounded-xl bg-paper-2"
              /></template>
            </ClientOnly>
            <p class="mt-2 px-1 text-xs text-muted">
              {{
                mapData.mode === 'grid'
                  ? t('species.map.grid', { deg: mapData.cellDeg })
                  : t('species.map.points')
              }}
            </p>
            <NuxtLinkLocale
              :to="{ path: '/explore', query: { species: species.id } }"
              class="mt-3 inline-flex items-center gap-1 px-1 text-sm font-medium text-forest-600 hover:text-forest-700"
            >
              {{ t('species.map.explore') }} <ArrowRightIcon class="size-4" />
            </NuxtLinkLocale>
          </div>

          <div class="space-y-5">
            <div v-if="family || order" class="card space-y-3 p-5 text-sm">
              <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">
                {{ t('species.taxonomy.title') }}
              </h2>
              <dl class="space-y-2">
                <div v-if="order" class="flex justify-between gap-3">
                  <dt class="text-muted">{{ t('species.taxonomy.order') }}</dt>
                  <dd class="text-right">
                    {{ order.name }}
                    <span class="block text-xs text-muted italic">{{ order.scientificName }}</span>
                  </dd>
                </div>
                <div v-if="family" class="flex justify-between gap-3">
                  <dt class="text-muted">{{ t('species.taxonomy.family') }}</dt>
                  <dd class="text-right">
                    {{ family.name }}
                    <span class="block text-xs text-muted italic">{{ family.scientificName }}</span>
                  </dd>
                </div>
              </dl>
              <NuxtLinkLocale
                v-if="family"
                :to="{ path: '/species', query: { family: family.scientificName } }"
                class="inline-flex items-center gap-1 font-medium text-forest-600 hover:text-forest-700"
              >
                {{ t('species.taxonomy.browseFamily', { family: family.name }) }}
                <ArrowRightIcon class="size-4" />
              </NuxtLinkLocale>
            </div>

            <div v-if="species.stats.firstSeenAt" class="card space-y-2 p-5 text-sm">
              <h2 class="text-xs font-semibold tracking-wider text-muted uppercase">
                {{ t('species.data') }}
              </h2>
              <p>{{ t('species.firstSeen', { date: formatDate(species.stats.firstSeenAt) }) }}</p>
              <p v-if="species.stats.lastSeenAt">
                {{ t('species.lastSeen', { date: formatDate(species.stats.lastSeenAt) }) }}
              </p>
            </div>

            <div v-if="articles.length" class="card p-3">
              <h2 class="px-2 pt-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">
                {{ t('species.related.articles') }}
              </h2>
              <NuxtLinkLocale
                v-for="a in articles"
                :key="a.id"
                :to="`/articles/${a.id}`"
                class="flex gap-3 rounded-lg p-2 hover:bg-paper-2/60"
              >
                <img
                  :src="sized(a.coverImageUrl, 200)"
                  alt=""
                  loading="lazy"
                  class="size-14 shrink-0 rounded-md object-cover"
                />
                <span class="min-w-0">
                  <span class="line-clamp-2 text-sm font-medium">{{ a.title }}</span>
                  <span class="text-xs text-muted">{{
                    formatDate(a.publishedAt ?? a.createdAt)
                  }}</span>
                </span>
              </NuxtLinkLocale>
            </div>
          </div>
        </aside>
      </div>
    </template>
  </div>
</template>
