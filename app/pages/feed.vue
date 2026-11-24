<script setup lang="ts">
import { computed } from 'vue'
import { useInfiniteQuery } from '@tanstack/vue-query'
import PageHeader from '~/components/ui/PageHeader.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'

definePageMeta({ middleware: 'auth' })
const { t } = useI18n()
const { feedApi } = useApi()

const query = useInfiniteQuery({
  queryKey: ['feed'],
  queryFn: ({ pageParam }) => feedApi.list(pageParam),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined)
})
useServerPrefetch(query)
const items = computed(() => query.data.value?.pages.flatMap((p) => p.items) ?? [])
useHead({ title: () => t('feed.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div>
    <PageHeader :title="t('feed.title')" :description="t('feed.desc')" />
    <div class="container-page py-10">
      <StateBlock v-if="query.isError.value" kind="error" :title="t('gallery.loadFailed')" @retry="query.refetch()" />
      <div v-else-if="query.isLoading.value" class="columns-2 gap-4 md:columns-3 lg:columns-4">
        <div v-for="i in 8" :key="i" class="mb-4 h-56 animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
      </div>
      <StateBlock v-else-if="!items.length" :title="t('feed.empty')" :message="t('feed.emptyHint')">
        <NuxtLinkLocale to="/gallery" class="btn btn-primary">{{ t('feed.discover') }}</NuxtLinkLocale>
      </StateBlock>
      <template v-else>
        <div class="columns-2 gap-4 md:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid">
          <PhotoCard v-for="p in items" :key="p.id" :photo="p" />
        </div>
        <div v-if="query.hasNextPage.value" class="mt-10 text-center">
          <button type="button" class="btn btn-outline" :disabled="query.isFetchingNextPage.value" @click="query.fetchNextPage()">{{ t('common.loadMore') }}</button>
        </div>
      </template>
    </div>
  </div>
</template>
