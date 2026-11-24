<script setup lang="ts">
import type { Locale } from '~/api'
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import PageHeader from '~/components/ui/PageHeader.vue'
import SearchBox from '~/components/ui/SearchBox.vue'
import TagChip from '~/components/ui/TagChip.vue'
import Pager from '~/components/ui/Pager.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import ArticleCard from '~/components/content/ArticleCard.vue'

const { t, locale } = useI18n()
const { articleApi } = useApi()
const { state, set } = useRouteQuery({ page: 1, q: '', tag: '', sort: 'latest' })
const { groups } = useTags()

const query = useQuery({
  queryKey: computed(() => ['articles', state.value, locale.value]),
  queryFn: () => articleApi.list({ ...state.value, sort: state.value.sort as 'latest' | 'popular', pageSize: 9, locale: locale.value as Locale }),
  placeholderData: keepPreviousData
})
useServerPrefetch(query)

const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })
const filtered = computed(() => !!(state.value.q || state.value.tag))
usePageSeo(() => ({ title: t('articles.title'), description: t('articles.desc') }))
</script>

<template>
  <div>
    <PageHeader :eyebrow="t('articles.eyebrow')" :title="t('articles.title')" :description="t('articles.desc')" />
    <div class="container-page py-10">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center">
        <SearchBox v-model="q" :placeholder="t('articles.searchPlaceholder')" class="lg:w-80" />
        <div class="flex gap-1 rounded-full bg-paper-2 p-1 lg:ml-auto">
          <button v-for="s in ['latest', 'popular']" :key="s" type="button" class="tab" :class="{ 'tab-active': state.sort === s }" @click="set({ sort: s })">{{ t(`common.${s}`) }}</button>
        </div>
      </div>
      <div class="scrollbar-none -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1">
        <button type="button" class="shrink-0 rounded-full" :aria-pressed="!state.tag" @click="set({ tag: '' })">
          <span class="inline-flex rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap transition" :class="!state.tag ? 'bg-forest-800 text-paper' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'">{{ t('common.all') }}</span>
        </button>
        <template v-for="g in groups" :key="g.key">
          <button v-for="tag in g.tags" :key="tag.key" type="button" class="shrink-0 rounded-full" :aria-pressed="state.tag === tag.key" @click="set({ tag: state.tag === tag.key ? '' : tag.key })">
            <TagChip :tag="tag.key" :active="state.tag === tag.key" size="md" />
          </button>
        </template>
      </div>
      <div class="mt-10">
        <StateBlock v-if="query.isError.value" kind="error" :title="t('articles.loadFailed')" @retry="query.refetch()" />
        <div v-else-if="query.isLoading.value" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="i in 6" :key="i" class="h-80 animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
        </div>
        <StateBlock v-else-if="!query.data.value?.items.length" :title="filtered ? t('articles.noMatch') : t('articles.empty')" :message="filtered ? t('articles.noMatchHint') : ''">
          <button v-if="filtered" type="button" class="btn btn-outline" @click="set({ q: '', tag: '' })">{{ t('common.clearFilters') }}</button>
        </StateBlock>
        <template v-else>
          <div class="grid gap-6 transition-opacity sm:grid-cols-2 lg:grid-cols-3" :class="{ 'opacity-60': query.isPlaceholderData.value }">
            <ArticleCard v-for="a in query.data.value.items" :key="a.id" :article="a" />
          </div>
          <Pager class="mt-12" :page="state.page" :total-pages="query.data.value.totalPages" @change="(p) => set({ page: p })" />
        </template>
      </div>
    </div>
  </div>
</template>
