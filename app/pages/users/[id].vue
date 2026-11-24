<script setup lang="ts">
import { computed, onServerPrefetch } from 'vue'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { Cog6ToothIcon, MapPinIcon, ArrowTopRightOnSquareIcon } from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import TagChip from '~/components/ui/TagChip.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import Pager from '~/components/ui/Pager.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import PostCard from '~/components/content/PostCard.vue'
import PollCard from '~/components/content/PollCard.vue'
import ArticleCard from '~/components/content/ArticleCard.vue'
import FollowButton from '~/components/content/FollowButton.vue'
import ContentMenu from '~/components/content/ContentMenu.vue'
import OutingCard from '~/components/outing/OutingCard.vue'
import TripCard from '~/components/trip/TripCard.vue'
import PhotographerStats from '~/components/photo/PhotographerStats.vue'
import LifeList from '~/components/user/LifeList.vue'
import IdentificationList from '~/components/user/IdentificationList.vue'
import { GROUPS } from '~/utils/species'

const id = useRouteId()
const { t } = useI18n()
const auth = useAuthStore()
const qc = useQueryClient()
const { userApi, photoApi, communityApi, pollApi, articleApi, outingApi } = useApi()
const { formatDate, authorName } = useFormat()
const isMe = computed(() => auth.user?.id === id.value)
// An empty `tab` means "the first tab with content", decided once the profile is known.
const { state, set } = useRouteQuery({ tab: '', page: 1 })

const profile = useQuery({ queryKey: computed(() => ['user', id.value]), queryFn: () => userApi.get(id.value) })
const notFound = computed(() => profile.error.value instanceof ApiError && profile.error.value.status === 404)
const user = computed(() => profile.data.value)
const system = computed(() => !!user.value?.system)

type Tab = 'photos' | 'outings' | 'species' | 'style' | 'identifications' | 'articles' | 'posts' | 'polls'
const tabs = computed<{ v: Tab; n?: number }[]>(() => {
  const s = user.value?.stats
  if (!s) return []
  if (system.value) return [{ v: 'photos', n: s.photoCount }, { v: 'species', n: s.speciesCount }]
  return [
    { v: 'photos' as const, n: s.photoCount },
    { v: 'outings' as const, n: s.outingCount ?? 0 },
    { v: 'species' as const, n: s.speciesCount },
    { v: 'style' as const },
    { v: 'identifications' as const, n: s.identificationCount ?? 0 },
    // Secondary tabs only when there is something in them.
    ...((s.articleCount ?? 0) > 0 ? [{ v: 'articles' as const, n: s.articleCount }] : []),
    ...(s.postCount > 0 ? [{ v: 'posts' as const, n: s.postCount }] : []),
    ...(s.pollCount > 0 ? [{ v: 'polls' as const, n: s.pollCount }] : [])
  ]
})
const tab = computed<Tab>(() => {
  const list = tabs.value
  if (state.value.tab && list.some((x) => x.v === state.value.tab)) return state.value.tab as Tab
  // First tab with content; statistics count as content when there are observations.
  return list.find((x) => (x.n ?? 0) > 0)?.v ?? 'photos'
})

const common = { placeholderData: keepPreviousData }
const on = (v: Tab) => computed(() => !!user.value && tab.value === v)
const photos = useQuery({
  queryKey: computed(() => ['photos', 'user', id.value, state.value.page]),
  queryFn: () => photoApi.list({ authorId: id.value, page: state.value.page, pageSize: 12 }),
  enabled: on('photos'),
  ...common
})
const outings = useQuery({
  queryKey: computed(() => ['outings', 'user', id.value, state.value.page]),
  queryFn: () => outingApi.list({ authorId: id.value, page: state.value.page, pageSize: 8 }),
  enabled: on('outings'),
  ...common
})
const trips = useQuery({ queryKey: computed(() => ['user', id.value, 'trips']), queryFn: () => userApi.trips(id.value), enabled: on('outings') })
const lifeList = useQuery({ queryKey: computed(() => ['user', id.value, 'species']), queryFn: () => userApi.lifeList(id.value), enabled: on('species') })
const identifications = useQuery({ queryKey: computed(() => ['user', id.value, 'identifications']), queryFn: () => userApi.identifications(id.value), enabled: on('identifications') })
const articles = useQuery({
  queryKey: computed(() => ['articles', 'user', id.value, state.value.page]),
  queryFn: () => articleApi.list({ authorId: id.value, page: state.value.page, pageSize: 9 }),
  enabled: on('articles'),
  ...common
})
const posts = useQuery({
  queryKey: computed(() => ['community', 'user', id.value, state.value.page]),
  queryFn: () => communityApi.list({ authorId: id.value, page: state.value.page, pageSize: 10 }),
  enabled: on('posts'),
  ...common
})
const polls = useQuery({
  queryKey: computed(() => ['polls', 'user', id.value, state.value.page]),
  queryFn: () => pollApi.list({ authorId: id.value, filter: 'all', page: state.value.page, pageSize: 9 }),
  enabled: on('polls'),
  ...common
})
const places = useQuery({ queryKey: computed(() => ['user', id.value, 'places']), queryFn: () => userApi.places(id.value), enabled: computed(() => !!user.value && !system.value) })

useServerPrefetch(profile)
// The tab (and so its query) is known only after the profile, so prefetch in two steps.
onServerPrefetch(async () => {
  await profile.suspense()
  if (!user.value) return
  const byTab = { photos, outings, species: lifeList, identifications, articles, posts, polls } as Record<string, { suspense: () => Promise<unknown> }>
  await Promise.allSettled([byTab[tab.value]?.suspense(), system.value ? undefined : places.suspense()])
})

const paged = computed(() => ({ photos, outings, articles, posts, polls })[tab.value as 'photos'])
const homeArea = computed(() => (user.value?.homeArea ? t(`area.${user.value.homeArea}`) : ''))
const specialties = computed(() => GROUPS.filter((g) => user.value?.specialties?.includes(g.value)))

const onFollowChange = (following: boolean, followerCount: number) => {
  qc.setQueryData(['user', id.value], (old: typeof profile.data.value) => (old ? { ...old, followedByMe: following, stats: { ...old.stats, followerCount } } : old))
}

usePageSeo(() => ({ title: user.value ? authorName(user.value) : null, description: system.value ? t('profile.system.body') : user.value?.bio }))
</script>

<template>
  <div>
    <StateBlock v-if="notFound" class="pt-24" :title="t('profile.notFound')" />
    <template v-else>
      <section class="border-b border-line bg-paper-2/50">
        <div class="container-page py-10 sm:py-12">
          <div v-if="!user" class="flex animate-pulse items-center gap-6">
            <div class="size-28 rounded-full bg-paper-2" />
            <div class="h-8 w-48 rounded bg-paper-2" />
          </div>

          <!-- System account (the iNaturalist import): explain where the records come from. -->
          <div v-else-if="system" class="flex flex-col gap-6 sm:flex-row sm:items-start">
            <UserAvatar :index="user.avatarIndex" :src="user.avatarUrl" :size="96" :name="authorName(user)" class="ring-4! ring-white!" />
            <div class="max-w-2xl flex-1">
              <div class="flex flex-wrap items-center gap-3">
                <h1 class="text-3xl font-black">{{ authorName(user) }}</h1>
                <span class="rounded-full bg-forest-100 px-2.5 py-0.5 text-xs text-forest-800">{{ t('source.systemBadge') }}</span>
              </div>
              <p class="mt-3 leading-relaxed text-ink-soft">{{ t('profile.system.body') }}</p>
              <ul class="mt-4 space-y-1.5 text-sm text-ink-soft">
                <li>· {{ t('profile.system.license') }}</li>
                <li>· {{ t('profile.system.grade') }}</li>
                <li>· {{ t('profile.system.location') }}</li>
              </ul>
              <a href="https://www.inaturalist.org/" target="_blank" rel="noopener" class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-forest-600 hover:text-forest-700">
                iNaturalist <ArrowTopRightOnSquareIcon class="size-4" />
              </a>
            </div>
            <dl class="flex gap-8 sm:text-right">
              <div><dd class="font-serif text-2xl font-black tabular-nums">{{ user.stats.photoCount }}</dd><dt class="text-xs text-muted">{{ t('style.observations') }}</dt></div>
              <div><dd class="font-serif text-2xl font-black tabular-nums">{{ user.stats.speciesCount }}</dd><dt class="text-xs text-muted">{{ t('style.species') }}</dt></div>
            </dl>
          </div>

          <template v-else>
            <div class="flex flex-col gap-6 sm:flex-row sm:items-start">
              <UserAvatar :index="user.avatarIndex" :src="user.avatarUrl" :size="112" :name="user.username" class="ring-4! ring-white!" />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-3">
                  <h1 class="text-3xl font-black">{{ user.username }}</h1>
                  <span v-if="user.role === 'ADMIN'" class="rounded-full bg-ochre-100 px-2.5 py-0.5 text-xs text-ochre-700">{{ t('common.official') }}</span>
                </div>
                <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  <span v-if="homeArea" class="inline-flex items-center gap-1"><MapPinIcon class="size-4" />{{ homeArea }}</span>
                  <span v-if="specialties.length">{{ t('profile.specialties') }}：{{ specialties.map((g) => t(`species.groups.${g.value}`)).join(t('common.listSep')) }}</span>
                  <span>{{ t('profile.joined', { date: formatDate(user.createdAt) }) }}</span>
                </p>
                <p class="mt-3 max-w-2xl leading-relaxed text-ink-soft">{{ user.bio || t('profile.noBio') }}</p>
                <div v-if="user.interests.length" class="mt-4 flex flex-wrap gap-1.5">
                  <TagChip v-for="tag in user.interests" :key="tag" :tag="tag" />
                </div>
              </div>
              <div class="flex flex-col gap-4 sm:items-end">
                <dl class="flex gap-6 text-center sm:text-right">
                  <div>
                    <dd class="font-serif text-2xl font-black tabular-nums">{{ user.stats.followerCount ?? 0 }}</dd>
                    <dt class="text-xs text-muted">{{ t('follow.followers') }}</dt>
                  </div>
                  <div>
                    <dd class="font-serif text-2xl font-black tabular-nums">{{ user.stats.followingCount ?? 0 }}</dd>
                    <dt class="text-xs text-muted">{{ t('follow.followingCount') }}</dt>
                  </div>
                  <div>
                    <dd class="font-serif text-2xl font-black tabular-nums">{{ user.stats.likesReceived }}</dd>
                    <dt class="text-xs text-muted">{{ t('profile.likesReceived') }}</dt>
                  </div>
                </dl>
                <div class="flex items-center gap-2">
                  <NuxtLinkLocale v-if="isMe" to="/settings" class="btn btn-outline btn-sm"><Cog6ToothIcon class="size-4" /> {{ t('profile.editProfile') }}</NuxtLinkLocale>
                  <template v-else>
                    <FollowButton :user-id="id" :following="user.followedByMe" size="sm" @change="onFollowChange" />
                    <ContentMenu target-type="user" :target-id="id" :author="{ id, username: user.username }" />
                  </template>
                </div>
              </div>
            </div>
            <div v-if="places.data.value?.length" class="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
              <span class="mr-1 text-xs font-semibold tracking-wider text-muted uppercase">{{ t('profile.places') }}</span>
              <NuxtLinkLocale
                v-for="p in places.data.value"
                :key="p.place.id"
                :to="`/places/${p.place.slug}`"
                class="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm ring-1 ring-line transition hover:ring-forest-300"
              >
                <MapPinIcon class="size-3.5 text-forest-500" />{{ p.place.name }}
                <span class="text-xs text-muted tabular-nums">{{ p.observationCount + p.outingCount }}</span>
              </NuxtLinkLocale>
            </div>
          </template>
        </div>
      </section>

      <div v-if="user" class="container-page py-8">
        <div class="scrollbar-none -mx-4 flex gap-6 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0" role="tablist">
          <button
            v-for="x in tabs"
            :key="x.v"
            type="button"
            role="tab"
            :aria-selected="tab === x.v"
            class="-mb-px shrink-0 border-b-2 px-1 pb-3 font-medium transition"
            :class="tab === x.v ? 'border-ochre-500 text-ink' : 'border-transparent text-muted hover:text-ink'"
            @click="set({ tab: x.v })"
          >
            {{ t(`profile.tabs.${x.v}`) }}<span v-if="x.n !== undefined" class="ml-1.5 text-sm text-muted tabular-nums">{{ x.n }}</span>
          </button>
        </div>

        <div v-if="tab === 'style'" class="mt-8"><PhotographerStats :user-id="id" /></div>

        <div v-else-if="tab === 'species'" class="mt-8">
          <div v-if="lifeList.isLoading.value" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div v-for="i in 5" :key="i" class="aspect-square animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
          </div>
          <StateBlock v-else-if="!lifeList.data.value?.items.length" :title="isMe ? t('profile.lifeEmptyMine') : t('profile.lifeEmpty')" :message="isMe ? t('profile.lifeEmptyHint') : ''">
            <NuxtLinkLocale v-if="isMe" to="/gallery/new" class="btn btn-primary">{{ t('gallery.share') }}</NuxtLinkLocale>
          </StateBlock>
          <LifeList v-else :list="lifeList.data.value" />
        </div>

        <div v-else-if="tab === 'identifications'" class="mt-8">
          <div v-if="identifications.isLoading.value" class="h-48 animate-pulse rounded-xl bg-paper-2" />
          <StateBlock v-else-if="!identifications.data.value?.total" :title="t('profile.ids.empty')" :message="isMe ? t('profile.ids.emptyHint') : ''">
            <NuxtLinkLocale v-if="isMe" to="/gallery/identify" class="btn btn-primary">{{ t('profile.ids.start') }}</NuxtLinkLocale>
          </StateBlock>
          <IdentificationList v-else :data="identifications.data.value" />
        </div>

        <div v-else class="mt-8">
          <div v-if="paged.isLoading.value" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div v-for="i in 4" :key="i" class="h-56 animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
          </div>
          <template v-else>
            <StateBlock v-if="!paged.data.value?.items.length" :title="isMe ? t('profile.emptyMine') : t('profile.empty')">
              <template v-if="isMe">
                <NuxtLinkLocale v-if="tab === 'photos'" to="/gallery/new" class="btn btn-primary">{{ t('gallery.share') }}</NuxtLinkLocale>
                <NuxtLinkLocale v-else-if="tab === 'outings'" to="/outings/new" class="btn btn-primary">{{ t('profile.newOuting') }}</NuxtLinkLocale>
              </template>
            </StateBlock>
            <template v-else>
              <div v-if="tab === 'photos'" class="columns-2 gap-4 md:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
                <PhotoCard v-for="p in photos.data.value?.items ?? []" :key="p.id" :photo="p" />
              </div>
              <div v-else-if="tab === 'outings'" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <OutingCard v-for="o in outings.data.value?.items ?? []" :key="o.id" :outing="o" />
              </div>
              <div v-else-if="tab === 'articles'" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <ArticleCard v-for="a in articles.data.value?.items ?? []" :key="a.id" :article="a" />
              </div>
              <div v-else-if="tab === 'posts'" class="max-w-3xl space-y-4">
                <PostCard v-for="p in posts.data.value?.items ?? []" :key="p.id" :post="p" />
              </div>
              <div v-else class="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <PollCard v-for="p in polls.data.value?.items ?? []" :key="p.id" :poll="p" />
              </div>
              <Pager class="mt-10" :page="state.page" :total-pages="paged.data.value.totalPages" @change="(p) => set({ page: p })" />
            </template>

            <section v-if="tab === 'outings' && trips.data.value?.length" class="mt-14">
              <h2 class="mb-5 text-xl font-black">{{ t('profile.trips') }}</h2>
              <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <TripCard v-for="tr in trips.data.value" :key="tr.id" :trip="tr" />
              </div>
            </section>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>
