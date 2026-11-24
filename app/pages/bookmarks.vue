<script setup lang="ts">
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import type { ArticleSummary, CommunityPostSummary, PhotoSummary } from '~/api'
import PageHeader from '~/components/ui/PageHeader.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import Pager from '~/components/ui/Pager.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'
import PostCard from '~/components/content/PostCard.vue'
import ArticleCard from '~/components/content/ArticleCard.vue'

definePageMeta({ middleware: 'auth' })
const { t } = useI18n()
const { userApi } = useApi()
const { state, set } = useRouteQuery({ type: 'photo', page: 1 })
const TYPES = ['photo', 'community', 'article'] as const

const query = useQuery({
  queryKey: computed(() => ['bookmarks', state.value.type, state.value.page]),
  queryFn: () => userApi.bookmarks(state.value.type as (typeof TYPES)[number], state.value.page),
  placeholderData: keepPreviousData
})
useServerPrefetch(query)
const items = computed(() => query.data.value?.items ?? [])
useHead({ title: () => t('bookmarks.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div>
    <PageHeader :title="t('bookmarks.title')" :description="t('bookmarks.desc')" />
    <div class="container-page py-8">
      <div class="flex gap-6 border-b border-line" role="tablist">
        <button
          v-for="type in TYPES"
          :key="type"
          type="button"
          role="tab"
          :aria-selected="state.type === type"
          class="-mb-px border-b-2 px-1 pb-3 font-medium transition"
          :class="state.type === type ? 'border-ochre-500 text-ink' : 'border-transparent text-muted hover:text-ink'"
          @click="set({ type })"
        >
          {{ t(`bookmarks.tabs.${type}`) }}
        </button>
      </div>
      <div class="mt-8">
        <StateBlock v-if="query.isError.value" kind="error" :title="t('gallery.loadFailed')" @retry="query.refetch()" />
        <div v-else-if="query.isLoading.value" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="i in 6" :key="i" class="h-56 animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
        </div>
        <StateBlock v-else-if="!items.length" :title="t('bookmarks.empty')" :message="t('bookmarks.emptyHint')" />
        <template v-else>
          <div v-if="state.type === 'photo'" class="columns-2 gap-4 md:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
            <PhotoCard v-for="p in items as PhotoSummary[]" :key="p.id" :photo="p" />
          </div>
          <div v-else-if="state.type === 'community'" class="max-w-3xl space-y-4">
            <PostCard v-for="p in items as CommunityPostSummary[]" :key="p.id" :post="p" />
          </div>
          <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <ArticleCard v-for="a in items as ArticleSummary[]" :key="a.id" :article="a" />
          </div>
          <Pager class="mt-10" :page="state.page" :total-pages="query.data.value?.totalPages ?? 1" @change="(p) => set({ page: p })" />
        </template>
      </div>
    </div>
  </div>
</template>
