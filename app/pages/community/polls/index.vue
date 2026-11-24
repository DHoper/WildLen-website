<script setup lang="ts">
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { ChartBarIcon } from '@heroicons/vue/24/outline'
import type { PollFilter } from '~/api'
import CommunityHeader from '~/components/community/CommunityHeader.vue'
import BoardChips from '~/components/forum/BoardChips.vue'
import Pager from '~/components/ui/Pager.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PollCard from '~/components/content/PollCard.vue'

const { t } = useI18n()
const auth = useAuthStore()
const { pollApi, communityApi } = useApi()
const categories = useQuery({
  queryKey: ['forum', 'categories'],
  queryFn: communityApi.categories,
  staleTime: 5 * 60_000
})
const { state, set } = useRouteQuery({ page: 1, filter: 'active' })

const filters = computed(() => [
  'active',
  'popular',
  'ended',
  ...(auth.isLoggedIn ? ['voted', 'mine'] : [])
])
const polls = useQuery({
  queryKey: computed(() => ['polls', state.value.filter, state.value.page, auth.user?.id]),
  queryFn: () => {
    const f = state.value.filter
    return pollApi.list({
      filter: (f === 'popular' ? 'active' : f) as PollFilter,
      sort: f === 'popular' ? 'popular' : 'latest',
      page: state.value.page,
      pageSize: 12
    })
  },
  placeholderData: keepPreviousData
})
useServerPrefetch(polls, categories)
usePageSeo(() => ({ title: t('community.tabs.polls'), description: t('community.desc') }))
</script>

<template>
  <div>
    <div>
      <CommunityHeader active="discuss">
        <template #actions>
          <NuxtLinkLocale to="/community/polls/new" class="btn btn-primary"
            ><ChartBarIcon class="size-4" /> {{ t('community.newPoll') }}</NuxtLinkLocale
          >
        </template>
      </CommunityHeader>
      <div class="container-page py-8">
        <BoardChips :categories="categories.data.value ?? []" active="polls" />
        <div class="scrollbar-none -mx-4 mt-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <button
            v-for="f in filters"
            :key="f"
            type="button"
            class="tab shrink-0"
            :class="{ 'tab-active': state.filter === f }"
            @click="set({ filter: f })"
          >
            {{ t(`community.pollFilters.${f}`) }}
          </button>
        </div>
        <div class="mt-6">
          <StateBlock
            v-if="polls.isError.value"
            kind="error"
            :title="t('community.pollsLoadFailed')"
            @retry="polls.refetch()"
          />
          <div v-else-if="polls.isPending.value" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div
              v-for="i in 6"
              :key="i"
              class="h-64 animate-pulse rounded-[var(--radius-card)] bg-paper-2"
            />
          </div>
          <StateBlock
            v-else-if="!polls.data.value?.items.length"
            :title="t('community.noPolls')"
            :message="t('community.noPollsHint')"
          >
            <NuxtLinkLocale to="/community/polls/new" class="btn btn-primary">{{
              t('community.newPoll')
            }}</NuxtLinkLocale>
          </StateBlock>
          <template v-else>
            <div class="grid items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <PollCard v-for="p in polls.data.value.items" :key="p.id" :poll="p" />
            </div>
            <Pager
              class="mt-10"
              :page="state.page"
              :total-pages="polls.data.value.totalPages"
              @change="(p) => set({ page: p })"
            />
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
