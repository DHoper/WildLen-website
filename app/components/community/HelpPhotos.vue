<script setup lang="ts">
import { computed } from 'vue'
import { useInfiniteQuery } from '@tanstack/vue-query'
import SearchBox from '~/components/ui/SearchBox.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PhotoCard from '~/components/content/PhotoCard.vue'

/** Observations that ask the community for help: an identification, or a critique. */
const props = defineProps<{ mode: 'identify' | 'critique' }>()
const { t } = useI18n()
const { photoApi } = useApi()
const { state, set } = useRouteQuery({ q: '' })

const query = useInfiniteQuery({
  queryKey: computed(() => ['photos', 'community', props.mode, state.value.q]),
  queryFn: ({ pageParam }) =>
    photoApi.list({
      q: state.value.q,
      sort: 'latest',
      quality: props.mode === 'identify' ? 'NEEDS_ID' : undefined,
      critique: props.mode === 'critique' ? 1 : undefined,
      page: pageParam,
      pageSize: 16
    }),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined)
})
useServerPrefetch(query)
const items = computed(() => query.data.value?.pages.flatMap((p) => p.items) ?? [])
const total = computed(() => query.data.value?.pages[0]?.total ?? 0)
const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })
</script>

<template>
  <div>
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <span v-if="!query.isLoading.value" class="text-sm text-muted">{{
        t(`communityHub.count.${mode}`, { n: total })
      }}</span>
      <SearchBox
        v-model="q"
        :placeholder="t('gallery.searchPlaceholder')"
        class="w-full sm:ml-auto sm:w-72"
      />
    </div>
    <div class="mt-6">
      <StateBlock
        v-if="query.isError.value"
        kind="error"
        :title="t('gallery.loadFailed')"
        @retry="query.refetch()"
      />
      <div
        v-else-if="query.isLoading.value"
        class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
      >
        <div
          v-for="i in 8"
          :key="i"
          class="aspect-[4/3] animate-pulse rounded-[var(--radius-card)] bg-paper-2"
        />
      </div>
      <StateBlock
        v-else-if="!items.length"
        :title="state.q ? t('gallery.noMatch') : t(`communityHub.empty.${mode}`)"
      />
      <div
        v-else
        class="columns-2 gap-4 md:columns-3 lg:columns-4 [&>*]:mb-4 [&>*]:break-inside-avoid"
      >
        <PhotoCard
          v-for="p in items"
          :key="p.id"
          :photo="p"
          :critique="mode === 'critique'"
          :to-anchor="mode === 'critique' ? 'critique' : 'identify'"
        />
      </div>
      <div v-if="query.hasNextPage.value" class="mt-10 text-center">
        <button
          type="button"
          class="btn btn-outline"
          :disabled="query.isFetchingNextPage.value"
          @click="query.fetchNextPage()"
        >
          {{ t('common.loadMore') }}
        </button>
      </div>
    </div>
  </div>
</template>
