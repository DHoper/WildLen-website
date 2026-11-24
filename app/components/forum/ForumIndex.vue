<script setup lang="ts">
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { PlusIcon } from '@heroicons/vue/20/solid'
import type { ForumFilter, ForumSort, Locale } from '~/api'
import SearchBox from '~/components/ui/SearchBox.vue'
import Pager from '~/components/ui/Pager.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import TopicRow from './TopicRow.vue'
import BoardChips from './BoardChips.vue'
import CommunityHeader from '~/components/community/CommunityHeader.vue'

/** Forum home (no `category`) or a single board. */
const props = defineProps<{ category?: string }>()
const { t } = useI18n()
const { labelOf } = useTags()
const { communityApi } = useApi()
const { state, set } = useRouteQuery({
  page: 1,
  q: '',
  tag: '',
  sort: 'activity',
  filter: '',
  language: ''
})

const categories = useQuery({
  queryKey: ['forum', 'categories'],
  queryFn: communityApi.categories,
  staleTime: 5 * 60_000
})
const topics = useQuery({
  queryKey: computed(() => ['community', 'forum', props.category ?? '', state.value]),
  queryFn: () =>
    communityApi.list({
      category: props.category,
      page: state.value.page,
      q: state.value.q,
      tag: state.value.tag,
      sort: state.value.sort as ForumSort,
      filter: (state.value.filter || undefined) as ForumFilter | undefined,
      language: (state.value.language || undefined) as Locale | undefined,
      pageSize: 20
    }),
  placeholderData: keepPreviousData
})
useServerPrefetch(categories, topics)

const board = computed(() => categories.data.value?.find((c) => c.key === props.category))
// Unknown board: render a not-found state, and answer 404 during SSR.
const unknownBoard = computed(() => !!props.category && !!categories.data.value && !board.value)
if (import.meta.server && props.category) {
  const event = useRequestEvent()
  onServerPrefetch(async () => {
    await categories.suspense().catch(() => undefined)
    if (unknownBoard.value && event) setResponseStatus(event, 404)
  })
}

const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })
const filter = computed({ get: () => state.value.filter, set: (v: string) => set({ filter: v }) })
const language = computed({
  get: () => state.value.language,
  set: (v: string) => set({ language: v })
})
const filtered = computed(
  () => !!(state.value.q || state.value.tag || state.value.filter || state.value.language)
)
const SORTS: ForumSort[] = ['activity', 'latest', 'popular']
const FILTERS = ['', 'unanswered', 'unsolved', 'solved'] as const
const newTopicLink = computed(() =>
  props.category
    ? { path: '/community/posts/new', query: { category: props.category } }
    : '/community/posts/new'
)

usePageSeo(() => ({
  title: board.value ? board.value.name : t('forum.title'),
  description: board.value ? board.value.description : t('forum.desc')
}))
</script>

<template>
  <StateBlock v-if="unknownBoard" class="pt-24" :title="t('forum.boardNotFound')">
    <NuxtLinkLocale to="/community" class="btn btn-primary">{{
      t('forum.allTopics')
    }}</NuxtLinkLocale>
  </StateBlock>
  <div v-else>
    <CommunityHeader active="discuss">
      <template #actions>
        <NuxtLinkLocale v-if="!board?.adminOnly" :to="newTopicLink" class="btn btn-primary"
          ><PlusIcon class="size-4" />{{ t('forum.newTopic') }}</NuxtLinkLocale
        >
      </template>
    </CommunityHeader>
    <div class="container-page py-8">
      <BoardChips :categories="categories.data.value ?? []" :active="category ?? ''" />
      <p v-if="board" class="mt-3 text-sm text-ink-soft">{{ board.description }}</p>

      <!-- Toolbar -->
      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div class="flex items-center gap-5 text-sm" role="tablist">
          <button
            v-for="s in SORTS"
            :key="s"
            type="button"
            role="tab"
            :aria-selected="state.sort === s"
            class="relative py-1.5 font-medium transition-colors"
            :class="
              state.sort === s
                ? 'text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-forest-700'
                : 'text-muted hover:text-ink'
            "
            @click="set({ sort: s })"
          >
            {{ t(`forum.sort.${s}`) }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2 sm:ml-auto">
          <label class="sr-only" for="forum-filter">{{ t('forum.statusFilter') }}</label>
          <select id="forum-filter" v-model="filter" class="input h-10 w-auto py-0 pr-8 text-sm">
            <option v-for="f in FILTERS" :key="f || 'all'" :value="f">
              {{ t(`forum.filters.${f || 'all'}`) }}
            </option>
          </select>
          <label class="sr-only" for="forum-language">{{ t('forum.languageFilter') }}</label>
          <select
            id="forum-language"
            v-model="language"
            class="input h-10 w-auto py-0 pr-8 text-sm"
          >
            <option value="">{{ t('forum.languages.all') }}</option>
            <option value="zh-TW">中文</option>
            <option value="en">English</option>
          </select>
          <SearchBox
            v-model="q"
            :placeholder="t('forum.searchPlaceholder')"
            class="w-full sm:w-56"
          />
        </div>
      </div>
      <p v-if="state.tag" class="mt-3 flex items-center gap-2 text-sm text-ink-soft">
        {{ t('forum.taggedWith', { tag: labelOf(state.tag) }) }}
        <button type="button" class="text-forest-600 hover:underline" @click="set({ tag: '' })">
          {{ t('common.clearFilters') }}
        </button>
      </p>

      <!-- Topic list -->
      <div class="mt-4 overflow-hidden rounded-xl border border-line bg-white">
        <div
          class="hidden grid-cols-[minmax(0,1fr)_6.5rem_3.5rem_3.5rem_4.5rem] gap-x-6 border-b border-line px-5 py-2.5 text-xs font-medium text-muted md:grid"
        >
          <span>{{ t('forum.topic') }}</span>
          <span>{{ t('forum.thread.participants') }}</span>
          <span class="text-center">{{ t('forum.replies') }}</span>
          <span class="text-center">{{ t('forum.views') }}</span>
          <span class="text-right">{{ t('forum.activity') }}</span>
        </div>
        <StateBlock
          v-if="topics.isError.value"
          kind="error"
          :title="t('forum.loadFailed')"
          @retry="topics.refetch()"
        />
        <ul v-else-if="topics.isPending.value" class="divide-y divide-line/70">
          <li v-for="i in 8" :key="i" class="space-y-2 px-5 py-4">
            <div class="h-4 w-2/3 animate-pulse rounded bg-paper-2" />
            <div class="h-3 w-1/3 animate-pulse rounded bg-paper-2" />
          </li>
        </ul>
        <StateBlock
          v-else-if="!topics.data.value?.items.length"
          :title="filtered ? t('forum.noMatch') : t('forum.noTopics')"
          :message="filtered ? t('community.noPostsFiltered') : t('forum.noTopicsHint')"
        >
          <button
            v-if="filtered"
            type="button"
            class="btn btn-outline"
            @click="set({ q: '', tag: '', filter: '', language: '' })"
          >
            {{ t('common.clearFilters') }}
          </button>
          <NuxtLinkLocale
            v-else-if="!board?.adminOnly"
            :to="newTopicLink"
            class="btn btn-primary"
            >{{ t('forum.newTopic') }}</NuxtLinkLocale
          >
        </StateBlock>
        <ul
          v-else
          class="divide-y divide-line/70 transition-opacity"
          :class="{ 'opacity-60': topics.isPlaceholderData.value }"
        >
          <TopicRow
            v-for="topic in topics.data.value.items"
            :key="topic.id"
            :topic="topic"
            :hide-category="!!category"
          />
        </ul>
      </div>
      <Pager
        v-if="topics.data.value"
        class="mt-8"
        :page="state.page"
        :total-pages="topics.data.value.totalPages"
        @change="(p) => set({ page: p })"
      />
    </div>
  </div>
</template>
