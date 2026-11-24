<script setup lang="ts">
import type { AreaKey, Locale } from '~/api'
import { computed, ref } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ArrowRightIcon, BookOpenIcon, CameraIcon, MapIcon, MapPinIcon, ShieldCheckIcon } from '@heroicons/vue/24/outline'
import ArticleCard from '~/components/content/ArticleCard.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import PostCard from '~/components/content/PostCard.vue'
import PollCard from '~/components/content/PollCard.vue'
import StatusBadge from '~/components/species/StatusBadge.vue'
import { sized } from '~/utils/image'

definePageMeta({ overlayHeader: true })

const { t, locale } = useI18n()
const { speciesName, formatMonth } = useFormat()
const auth = useAuthStore()
const { articleApi, photoApi, communityApi, pollApi, speciesApi } = useApi()

const HERO_IMAGE = 'https://images.unsplash.com/photo-1474511320723-9a56873867b5?auto=format&fit=crop&q=80'
const pillars = computed(() => [
  { key: 'record', icon: BookOpenIcon, title: t('home.pillars.record.title'), line: t('home.pillars.record.line') },
  { key: 'explore', icon: MapPinIcon, title: t('home.pillars.explore.title'), line: t('home.pillars.explore.line') },
  { key: 'protect', icon: ShieldCheckIcon, title: t('home.pillars.protect.title'), line: t('home.pillars.protect.line') }
])

const month = new Date().getMonth() + 1
const articles = useQuery({ queryKey: computed(() => ['articles', 'home', locale.value]), queryFn: () => articleApi.list({ pageSize: 3, locale: locale.value as Locale }) })
/** Items in the visitor's language first, topped up with the rest so sections never look empty. */
const preferLocale = async <T extends { id: number }>(fetch: (language?: Locale) => Promise<{ items: T[] }>, size: number) => {
  const mine = (await fetch(locale.value as Locale)).items
  if (mine.length >= size) return mine.slice(0, size)
  const rest = (await fetch()).items.filter((p) => !mine.some((m) => m.id === p.id))
  return [...mine, ...rest].slice(0, size)
}
const photos = useQuery({
  queryKey: computed(() => ['photos', 'home', locale.value]),
  queryFn: () => preferLocale((language) => photoApi.list({ pageSize: 8, sort: 'popular', language }), 8)
})
/**
 * Species recorded most this month, per area: seasons are reversed between hemispheres, so a
 * single site-wide list would mix Hokkaido winter with Australian summer. Areas with fewer
 * than four species this month are left out; with none left the section is hidden.
 */
const MIN_SEASON = 4
const inSeason = useQuery({
  queryKey: ['species', 'in-season', 'areas', month],
  queryFn: async () => (await speciesApi.inSeasonByArea(month, 6)).filter((l) => l.items.length >= MIN_SEASON)
})
const seasonAreas = computed(() => inSeason.data.value ?? [])
const pickedArea = ref<AreaKey | ''>('')
/** Taiwan first for Chinese readers; otherwise the area with the most records this month. */
const defaultArea = computed(() => {
  const list = seasonAreas.value
  if (locale.value === 'zh-TW' && list.some((l) => l.area === 'taiwan')) return 'taiwan'
  const total = (l: (typeof list)[number]) => l.items.reduce((n, s) => n + s.monthCount, 0)
  return [...list].sort((x, y) => total(y) - total(x))[0]?.area ?? ''
})
const activeArea = computed(() => (pickedArea.value && seasonAreas.value.some((l) => l.area === pickedArea.value) ? pickedArea.value : defaultArea.value))
const seasonItems = computed(() => seasonAreas.value.find((l) => l.area === activeArea.value)?.items ?? [])
const posts = useQuery({
  queryKey: computed(() => ['community', 'home', locale.value]),
  queryFn: () => preferLocale((language) => communityApi.list({ pageSize: 3, language }), 3)
})
// Polls in the visitor's language first (polls carry no language field; detect from the title).
const polls = useQuery({
  queryKey: computed(() => ['polls', 'home', locale.value]),
  queryFn: async () => {
    const res = await pollApi.list({ pageSize: 8, filter: 'active', sort: 'popular' })
    const mine = res.items.filter((p) => guessLocale(p.title) === locale.value)
    return { ...res, items: [...mine, ...res.items.filter((p) => !mine.includes(p))].slice(0, 2) }
  }
})
useServerPrefetch(articles, photos, inSeason, posts, polls)

const featured = computed(() => articles.data.value?.items[0])
const restArticles = computed(() => articles.data.value?.items.slice(1) ?? [])

usePageSeo(() => ({ title: null, description: t('meta.description') }))
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="relative flex min-h-[600px] flex-col overflow-hidden bg-forest-950 text-white sm:h-[92svh]">
      <img
        :src="sized(HERO_IMAGE, 2200)"
        alt=""
        class="absolute inset-0 size-full animate-[kenburns_18s_ease-out_both] object-cover motion-reduce:animate-none"
        fetchpriority="high"
      />
      <div class="absolute inset-0 bg-gradient-to-r from-forest-950/85 via-forest-950/45 to-forest-950/10" />
      <div class="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-forest-950/90 to-transparent" />

      <div class="container-page relative flex flex-1 flex-col justify-center pt-28 pb-12">
        <p class="animate-fade-up text-sm font-medium tracking-[0.2em] text-ochre-300">{{ t('home.hero.eyebrow') }}</p>
        <h1 class="mt-5 max-w-4xl animate-fade-up font-serif text-[2.6rem] leading-[1.15] font-black tracking-tight whitespace-pre-line sm:text-6xl lg:text-7xl">{{ t('home.hero.title') }}</h1>
        <p class="mt-6 max-w-xl animate-fade-up text-base leading-relaxed text-white/80 sm:text-lg">{{ t('home.hero.desc') }}</p>
        <div class="mt-9 flex animate-fade-up flex-wrap items-center gap-3">
          <NuxtLinkLocale :to="auth.isLoggedIn ? '/gallery/new' : '/register'" class="btn bg-ochre-500 px-6 py-3 text-base text-white hover:bg-ochre-600">
            <CameraIcon class="size-5" />{{ auth.isLoggedIn ? t('home.hero.ctaUpload') : t('home.hero.ctaJoin') }}
          </NuxtLinkLocale>
          <NuxtLinkLocale to="/explore" class="btn px-6 py-3 text-base text-white ring-1 ring-white/40 backdrop-blur-sm hover:bg-white/10">
            <MapIcon class="size-5" />{{ t('home.hero.ctaExplore') }}
          </NuxtLinkLocale>
        </div>
      </div>

      <!-- What WildLens is for: informational, not interactive -->
      <div class="relative border-t border-white/15 bg-forest-950/40 backdrop-blur-sm">
        <dl class="container-page grid divide-white/10 sm:grid-cols-3 sm:divide-x">
          <div v-for="p in pillars" :key="p.key" class="flex gap-3.5 py-5 sm:px-6 sm:first:pl-0">
            <component :is="p.icon" class="mt-0.5 size-5 shrink-0 text-ochre-300" />
            <div>
              <dt class="text-sm font-semibold">{{ p.title }}</dt>
              <dd class="mt-1 text-sm leading-relaxed text-white/65">{{ p.line }}</dd>
            </div>
          </div>
        </dl>
      </div>
    </section>

    <div id="home-content">
      <!-- In season -->
      <section v-if="seasonItems.length" class="container-page pt-20">
        <p class="eyebrow">{{ t('home.inSeason.eyebrow') }}</p>
        <h2 class="mt-2 text-3xl font-black sm:text-4xl">{{ t('home.inSeason.title', { month: formatMonth(month) }) }}</h2>
        <p class="mt-3 max-w-xl text-ink-soft">{{ t('home.inSeason.desc') }}</p>
        <div class="mt-6 flex flex-wrap gap-1.5" role="tablist">
          <button
            v-for="l in seasonAreas"
            :key="l.area"
            type="button"
            role="tab"
            :aria-selected="activeArea === l.area"
            class="rounded-full px-3.5 py-1.5 text-sm ring-1 transition"
            :class="activeArea === l.area ? 'bg-forest-800 text-paper ring-forest-800' : 'bg-white text-ink-soft ring-line hover:ring-forest-300'"
            @click="pickedArea = l.area"
          >
            {{ t(`area.${l.area}`) }}
          </button>
        </div>
        <div class="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <NuxtLinkLocale v-for="s in seasonItems" :key="s.id" :to="`/species/${s.id}`" class="group relative aspect-[3/4] overflow-hidden rounded-[var(--radius-card)] bg-forest-800">
            <img v-if="s.coverUrl" :src="sized(s.coverUrl, 500)" :alt="speciesName(s)" loading="lazy" class="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
            <StatusBadge :status="s.status" class="absolute top-3 left-3" />
            <div class="absolute inset-x-0 bottom-0 p-3 text-white">
              <p class="font-serif font-bold">{{ speciesName(s) }}</p>
              <p class="mt-0.5 text-[11px] text-ochre-300">{{ t('home.inSeason.records', { n: s.monthCount }, s.monthCount) }}</p>
            </div>
          </NuxtLinkLocale>
        </div>
      </section>

      <!-- Stories -->
      <section class="container-page py-20">
        <div class="mb-10 flex items-end justify-between gap-4">
          <div>
            <p class="eyebrow">{{ t('home.stories.eyebrow') }}</p>
            <h2 class="mt-2 text-3xl font-black sm:text-4xl">{{ t('home.stories.title') }}</h2>
          </div>
          <NuxtLinkLocale to="/articles" class="btn btn-ghost hidden sm:inline-flex">{{ t('home.stories.all') }} <ArrowRightIcon class="size-4" /></NuxtLinkLocale>
        </div>
        <div v-if="featured" class="grid gap-6 lg:grid-cols-2">
          <ArticleCard :article="featured" featured class="lg:col-span-2" />
          <ArticleCard v-for="a in restArticles" :key="a.id" :article="a" />
        </div>
        <div v-else-if="articles.isLoading.value" class="grid gap-6 lg:grid-cols-2">
          <div v-for="i in 3" :key="i" class="h-80 animate-pulse rounded-[var(--radius-card)] bg-paper-2" :class="i === 1 ? 'lg:col-span-2' : ''" />
        </div>
      </section>

      <!-- Gallery -->
      <section class="bg-forest-900 py-20 text-paper">
        <div class="container-page">
          <div class="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p class="eyebrow text-ochre-300">{{ t('home.gallery.eyebrow') }}</p>
              <h2 class="mt-2 text-3xl font-black sm:text-4xl">{{ t('home.gallery.title') }}</h2>
              <p class="mt-3 max-w-lg text-forest-300">{{ t('home.gallery.desc') }}</p>
            </div>
            <div class="flex gap-2">
              <NuxtLinkLocale to="/explore" class="btn border border-white/20 text-paper hover:bg-white/10"><MapIcon class="size-4" /> {{ t('home.gallery.map') }}</NuxtLinkLocale>
              <NuxtLinkLocale to="/gallery" class="btn bg-paper text-ink hover:bg-white">{{ t('home.gallery.wall') }} <ArrowRightIcon class="size-4" /></NuxtLinkLocale>
            </div>
          </div>
          <div class="columns-2 gap-4 md:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
            <PhotoCard v-for="p in photos.data.value ?? []" :key="p.id" :photo="p" />
          </div>
        </div>
      </section>

      <!-- Community -->
      <section class="container-page py-20">
        <div class="mb-10 flex items-end justify-between gap-4">
          <div>
            <p class="eyebrow">{{ t('home.community.eyebrow') }}</p>
            <h2 class="mt-2 text-3xl font-black sm:text-4xl">{{ t('home.community.title') }}</h2>
          </div>
          <NuxtLinkLocale to="/community" class="btn btn-ghost hidden sm:inline-flex">{{ t('home.community.all') }} <ArrowRightIcon class="size-4" /></NuxtLinkLocale>
        </div>
        <div class="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div class="space-y-4"><PostCard v-for="p in posts.data.value ?? []" :key="p.id" :post="p" /></div>
          <div class="space-y-4"><PollCard v-for="p in polls.data.value?.items ?? []" :key="p.id" :poll="p" /></div>
        </div>
      </section>

      <!-- Join -->
      <section v-if="!auth.isLoggedIn" class="container-page">
        <div class="relative overflow-hidden rounded-3xl bg-forest-800 px-6 py-16 text-center text-paper sm:px-16">
          <img :src="sized('https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&q=80', 1600)" alt="" class="absolute inset-0 size-full object-cover opacity-25" loading="lazy" />
          <div class="relative">
            <h2 class="text-3xl font-black sm:text-4xl">{{ t('home.join.title') }}</h2>
            <p class="mx-auto mt-4 max-w-md text-forest-100">{{ t('home.join.desc') }}</p>
            <NuxtLinkLocale to="/register" class="btn mt-8 bg-ochre-500 px-8 py-3 text-base text-white hover:bg-ochre-600">{{ t('home.join.cta') }}</NuxtLinkLocale>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
@keyframes kenburns {
  from {
    transform: scale(1.08);
  }
  to {
    transform: scale(1);
  }
}
</style>
