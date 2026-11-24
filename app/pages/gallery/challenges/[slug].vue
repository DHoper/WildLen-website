<script setup lang="ts">
import { computed, ref } from 'vue'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowLeftIcon, CheckIcon, PlusIcon, TrophyIcon, XMarkIcon, HeartIcon } from '@heroicons/vue/24/outline'
import { HeartIcon as HeartSolid } from '@heroicons/vue/24/solid'
import { ApiError, type ChallengeEntry } from '~/api'
import PhaseTimeline from '~/components/challenge/PhaseTimeline.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import Pager from '~/components/ui/Pager.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import { sized } from '~/utils/image'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { t } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const requireAuth = useRequireAuth()
const { timeUntil, speciesName } = useFormat()
const { challengeApi, photoApi } = useApi()
const { state, set } = useRouteQuery({ page: 1, sort: 'recent' })

const challenge = useQuery({ queryKey: computed(() => ['challenge', slug.value]), queryFn: () => challengeApi.get(slug.value) })
const entries = useQuery({
  queryKey: computed(() => ['challenge', slug.value, 'entries', state.value]),
  queryFn: () => challengeApi.entries(slug.value, { page: state.value.page, sort: state.value.sort as 'recent' | 'top' }),
  placeholderData: keepPreviousData
})
useServerPrefetch(challenge, entries)
const c = computed(() => challenge.data.value)
const notFound = computed(() => challenge.error.value instanceof ApiError && challenge.error.value.status === 404)

const myEntries = computed(() => c.value?.me?.entries ?? [])
const votesUsed = computed(() => c.value?.me?.votes.length ?? 0)
const votesLeft = computed(() => (c.value ? c.value.limits.votes - votesUsed.value : 0))
const canEnter = computed(() => c.value?.phase === 'open' && myEntries.value.length < (c.value?.limits.entries ?? 0))
const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['challenge', slug.value] }), qc.invalidateQueries({ queryKey: ['challenges'] })])

// Podium for finished challenges (from the first page sorted by votes).
const podium = useQuery({
  queryKey: computed(() => ['challenge', slug.value, 'podium']),
  queryFn: () => challengeApi.entries(slug.value, { sort: 'top', pageSize: 3 }),
  enabled: computed(() => c.value?.phase === 'ended')
})

// ── Enter: pick one of my photos ──
const picking = ref(false)
const myPhotos = useQuery({
  queryKey: computed(() => ['photos', 'mine', auth.user?.id]),
  queryFn: () => photoApi.list({ authorId: auth.user!.id, pageSize: 50 }),
  enabled: computed(() => picking.value && !!auth.user)
})
const enteredIds = computed(() => new Set(myEntries.value.map((e) => e.photoId)))
const openPicker = () => {
  if (!requireAuth(t('challenge.signInToEnter'))) return
  picking.value = true
}
const enter = async (photoId: number) => {
  try {
    await challengeApi.enter(slug.value, photoId)
    picking.value = false
    ui.toast(t('challenge.entered'))
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}
const withdraw = async (e: ChallengeEntry) => {
  const ok = await ui.confirm({ title: t('challenge.withdrawTitle'), confirmText: t('challenge.withdraw') })
  if (!ok) return
  try {
    await challengeApi.withdraw(slug.value, e.id)
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}

// ── Vote ──
const voting = ref<number | null>(null)
const toggleVote = async (e: ChallengeEntry) => {
  if (!requireAuth(t('challenge.signInToVote'))) return
  voting.value = e.id
  try {
    if (e.votedByMe) await challengeApi.unvote(slug.value, e.id)
    else await challengeApi.vote(slug.value, e.id)
    await refresh()
  } catch (err) {
    ui.toastError(err)
  } finally {
    voting.value = null
  }
}

const MEDAL = ['#d4a72c', '#a8b0b8', '#b87333']
usePageSeo(() => ({ title: c.value?.title, description: c.value?.brief, image: c.value ? sized(c.value.coverUrl, 1200) : null }))
</script>

<template>
  <div>
    <StateBlock v-if="notFound" class="pt-24" :title="t('challenge.notFound')">
      <NuxtLinkLocale to="/gallery/challenges" class="btn btn-primary">{{ t('challenge.title') }}</NuxtLinkLocale>
    </StateBlock>
    <div v-else-if="!c" class="container-page py-10"><div class="h-72 animate-pulse rounded-[var(--radius-card)] bg-paper-2" /></div>

    <template v-else>
      <!-- Hero -->
      <header class="relative isolate overflow-hidden bg-forest-950 text-white">
        <img :src="sized(c.coverUrl, 2000)" alt="" :style="{ objectPosition: c.coverPosition }" class="absolute inset-0 -z-10 size-full object-cover opacity-60" />
        <div class="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950 via-forest-950/70 to-forest-950/30" />
        <div class="container-page py-10 sm:py-14">
          <NuxtLinkLocale to="/gallery/challenges" class="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"><ArrowLeftIcon class="size-4" />{{ t('challenge.title') }}</NuxtLinkLocale>
          <div class="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div>
              <span class="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold ring-1 ring-white/25">{{ t(`challenge.phase.${c.phase}`) }}</span>
              <h1 class="mt-4 font-serif text-4xl font-black sm:text-5xl">{{ c.title }}</h1>
              <p class="mt-4 max-w-2xl text-white/85">{{ c.brief }}</p>
              <p v-if="c.speciesGroup" class="mt-3 text-sm text-ochre-300">{{ t('challenge.groupOnly', { group: t(`species.groups.${c.speciesGroup}`) }) }}</p>
            </div>
            <div class="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur">
              <PhaseTimeline :challenge="c" light />
              <dl class="mt-5 grid grid-cols-2 gap-3 text-center">
                <div><dd class="text-2xl font-bold tabular-nums">{{ c.entryCount }}</dd><dt class="text-xs text-white/70">{{ t('challenge.entriesLabel') }}</dt></div>
                <div><dd class="text-2xl font-bold tabular-nums">{{ c.participantCount }}</dd><dt class="text-xs text-white/70">{{ t('challenge.participantsLabel') }}</dt></div>
              </dl>
              <p v-if="c.phase !== 'ended'" class="mt-4 text-center text-sm text-white/80">
                {{ t(`challenge.deadline.${c.phase}`, { left: timeUntil(c.phase === 'open' ? c.submitEndsAt : c.phase === 'voting' ? c.voteEndsAt : c.startsAt) }) }}
              </p>
              <button v-if="c.phase === 'open'" type="button" class="btn mt-4 w-full bg-ochre-500 text-white hover:bg-ochre-600 disabled:opacity-60" :disabled="!!auth.user && !canEnter" @click="openPicker">
                <PlusIcon class="size-4" />{{ auth.user && !canEnter ? t('challenge.entryLimitReached') : t('challenge.cta.enter') }}
              </button>
              <p v-if="c.phase === 'open' && auth.user" class="mt-2 text-center text-xs text-white/70">{{ t('challenge.myEntries', { n: myEntries.length, max: c.limits.entries }) }}</p>
              <p v-if="c.phase === 'voting'" class="mt-4 rounded-lg bg-white/10 py-2 text-center text-sm">{{ auth.user ? t('challenge.votesLeft', { n: votesLeft, max: c.limits.votes }) : t('challenge.signInToVote') }}</p>
            </div>
          </div>
        </div>
      </header>

      <div class="container-page grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div class="min-w-0">
          <!-- Podium -->
          <section v-if="c.phase === 'ended' && podium.data.value?.items.length" class="mb-12">
            <h2 class="flex items-center gap-2 text-2xl font-black"><TrophyIcon class="size-6 text-ochre-500" />{{ t('challenge.results') }}</h2>
            <div class="mt-6 grid gap-5 sm:grid-cols-3">
              <NuxtLinkLocale v-for="(e, i) in podium.data.value.items" :key="e.id" :to="`/gallery/${e.photo.id}`" class="group overflow-hidden rounded-[var(--radius-card)] border border-line bg-white" :class="i === 0 ? 'sm:col-span-3 sm:grid sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''">
                <div class="relative overflow-hidden bg-paper-2" :class="i === 0 ? 'aspect-[16/10]' : 'aspect-[4/3]'">
                  <img v-if="e.photo.cover" :src="sized(e.photo.cover.url, i === 0 ? 1400 : 700)" alt="" class="size-full object-cover transition duration-700 group-hover:scale-105" />
                  <span class="absolute top-3 left-3 grid size-9 place-items-center rounded-full font-serif text-lg font-black text-white shadow-lg" :style="{ backgroundColor: MEDAL[i] }">{{ i + 1 }}</span>
                </div>
                <div class="flex flex-col justify-center p-5">
                  <p class="text-xs font-semibold tracking-wider uppercase" :style="{ color: MEDAL[i] }">{{ t(`challenge.place.${i + 1}`) }}</p>
                  <h3 class="mt-1 font-serif text-xl font-bold">{{ e.photo.title }}</h3>
                  <p class="mt-2 flex items-center gap-2 text-sm text-ink-soft"><UserAvatar :index="e.photo.author.avatarIndex" :src="e.photo.author.avatarUrl" :name="e.photo.author.username" :size="22" />{{ e.photo.author.username }}</p>
                  <p class="mt-3 text-sm font-semibold text-ochre-700">{{ t('challenge.voteCount', { n: e.voteCount ?? 0 }) }}</p>
                  <p v-if="e.photo.species" class="mt-1 text-xs text-muted">{{ speciesName(e.photo.species) }} · {{ e.photo.locationName }}</p>
                  <span v-if="i === 0" class="mt-5 text-sm font-medium text-forest-600 group-hover:underline">{{ t('challenge.viewPhoto') }} →</span>
                </div>
              </NuxtLinkLocale>
            </div>
          </section>

          <!-- Entries -->
          <div class="flex items-center justify-between gap-4">
            <h2 class="text-xl font-bold">{{ t('challenge.allEntries') }}</h2>
            <div v-if="c.phase === 'ended'" class="flex gap-4 text-sm">
              <button v-for="s in ['top', 'recent']" :key="s" type="button" :class="state.sort === s ? 'font-semibold text-ink' : 'text-muted hover:text-ink'" @click="set({ sort: s })">{{ t(`challenge.sort.${s}`) }}</button>
            </div>
          </div>
          <p v-if="c.phase === 'voting'" class="mt-2 text-sm text-ink-soft">{{ t('challenge.blindVoting') }}</p>
          <StateBlock v-if="entries.data.value && !entries.data.value.items.length" class="mt-6" :title="c.phase === 'upcoming' ? t('challenge.notStarted') : t('challenge.noEntries')" />
          <div class="mt-6 columns-2 gap-4 md:columns-3 [&>*]:mb-4" :class="{ 'opacity-60': entries.isPlaceholderData.value }">
            <article v-for="e in entries.data.value?.items ?? []" :key="e.id" class="group relative break-inside-avoid overflow-hidden rounded-xl border border-line bg-white">
              <NuxtLinkLocale :to="`/gallery/${e.photo.id}`" class="block overflow-hidden bg-paper-2">
                <img v-if="e.photo.cover" :src="sized(e.photo.cover.url, 700)" :alt="e.photo.title" class="w-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" />
              </NuxtLinkLocale>
              <span v-if="e.rank" class="absolute top-2 left-2 grid size-7 place-items-center rounded-full text-xs font-black text-white shadow" :style="{ backgroundColor: MEDAL[e.rank - 1] }">{{ e.rank }}</span>
              <div class="flex items-center gap-2 p-3">
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm font-semibold">{{ e.photo.title }}</p>
                  <p class="truncate text-xs text-muted">{{ e.photo.author.username }}<template v-if="e.photo.species"> · {{ speciesName(e.photo.species) }}</template></p>
                </div>
                <button
                  v-if="c.phase === 'voting' && !e.mine"
                  type="button"
                  class="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition"
                  :class="e.votedByMe ? 'bg-rust-500 text-white' : 'bg-paper-2 text-ink-soft hover:bg-rust-100 hover:text-rust-600'"
                  :disabled="voting === e.id || (!e.votedByMe && !!auth.user && votesLeft <= 0)"
                  :aria-pressed="e.votedByMe"
                  @click="toggleVote(e)"
                >
                  <component :is="e.votedByMe ? HeartSolid : HeartIcon" class="size-4" />{{ e.votedByMe ? t('challenge.voted') : t('challenge.vote') }}
                </button>
                <span v-else-if="e.voteCount !== null" class="shrink-0 text-xs font-semibold text-ochre-700">{{ t('challenge.voteCount', { n: e.voteCount }) }}</span>
                <button v-else-if="e.mine && c.phase === 'open'" type="button" class="shrink-0 text-xs text-muted hover:text-rust-600" @click="withdraw(e)">{{ t('challenge.withdraw') }}</button>
                <span v-else-if="e.mine" class="shrink-0 rounded bg-forest-100 px-1.5 py-0.5 text-[11px] text-forest-700">{{ t('challenge.mine') }}</span>
              </div>
            </article>
          </div>
          <Pager v-if="entries.data.value" class="mt-8" :page="state.page" :total-pages="entries.data.value.totalPages" @change="(p) => set({ page: p })" />
        </div>

        <aside class="space-y-6 lg:sticky lg:top-32 lg:self-start">
          <section class="rounded-xl border border-line bg-white p-5">
            <h2 class="text-sm font-semibold">{{ t('challenge.rules') }}</h2>
            <ul class="mt-3 space-y-2 text-sm text-ink-soft">
              <li v-for="r in c.rules" :key="r" class="flex gap-2"><CheckIcon class="mt-0.5 size-4 shrink-0 text-forest-600" />{{ r }}</li>
            </ul>
          </section>
          <NuxtLinkLocale to="/guidelines" class="block rounded-xl border border-line/80 p-4 text-xs text-ink-soft hover:border-forest-300">{{ t('challenge.ethics') }}</NuxtLinkLocale>
        </aside>
      </div>

      <!-- Photo picker -->
      <Teleport to="body">
        <div v-if="picking" class="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" @click.self="picking = false">
          <div class="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-paper shadow-2xl" role="dialog" aria-modal="true" :aria-label="t('challenge.pickTitle')">
            <div class="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 class="font-bold">{{ t('challenge.pickTitle') }}</h2>
                <p class="text-xs text-muted">{{ t('challenge.pickHint', { n: c.limits.entries - myEntries.length }) }}</p>
              </div>
              <button type="button" class="rounded-full p-2 hover:bg-paper-2" :aria-label="t('common.close')" @click="picking = false"><XMarkIcon class="size-5" /></button>
            </div>
            <div class="overflow-y-auto p-5">
              <div v-if="myPhotos.isPending.value" class="grid grid-cols-3 gap-3"><div v-for="i in 6" :key="i" class="aspect-square animate-pulse rounded-lg bg-paper-2" /></div>
              <StateBlock v-else-if="!myPhotos.data.value?.items.length" :title="t('challenge.noPhotos')">
                <NuxtLinkLocale to="/gallery/new" class="btn btn-primary">{{ t('gallery.share') }}</NuxtLinkLocale>
              </StateBlock>
              <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <button
                  v-for="p in myPhotos.data.value.items"
                  :key="p.id"
                  type="button"
                  class="group relative overflow-hidden rounded-lg text-left ring-2 ring-transparent transition enabled:hover:ring-forest-500 disabled:opacity-50"
                  :disabled="enteredIds.has(p.id)"
                  @click="enter(p.id)"
                >
                  <img v-if="p.cover" :src="sized(p.cover.url, 400)" alt="" class="aspect-square w-full object-cover" loading="lazy" />
                  <span class="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/75 to-transparent px-2 pt-6 pb-1.5 text-xs text-white">{{ enteredIds.has(p.id) ? t('challenge.alreadyIn') : p.title }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </Teleport>
    </template>
  </div>
</template>
