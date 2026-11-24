<script setup lang="ts">
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { MapPinIcon } from '@heroicons/vue/24/outline'
import { AREA_KEYS, type SpeciesGroup } from '~/api'
import CommunityHeader from '~/components/community/CommunityHeader.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import SearchBox from '~/components/ui/SearchBox.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import Pager from '~/components/ui/Pager.vue'
import { GROUPS } from '~/utils/species'

/** Photographer directory: who records where, and what they specialise in. */
const { t } = useI18n()
const { userApi } = useApi()
const { state, set } = useRouteQuery({ q: '', area: '', group: '', sort: 'active', page: 1 })
const members = useQuery({
  queryKey: computed(() => ['members', state.value]),
  queryFn: () =>
    userApi.members({
      q: state.value.q || undefined,
      area: state.value.area || undefined,
      group: (state.value.group || undefined) as SpeciesGroup | undefined,
      sort: state.value.sort as 'active' | 'species' | 'new',
      page: state.value.page,
      pageSize: 24
    }),
  placeholderData: keepPreviousData
})
useServerPrefetch(members)
const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })
const SORTS = ['active', 'species', 'new'] as const
const filtered = computed(() => !!(state.value.q || state.value.area || state.value.group))
usePageSeo(() => ({
  title: t('communityHub.sections.members'),
  description: t('communityHub.descriptions.members')
}))
</script>

<template>
  <div>
    <CommunityHeader active="members" />
    <div class="container-page py-8">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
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
            {{ t(`communityHub.memberSort.${s}`) }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2 lg:ml-auto">
          <label class="sr-only" for="member-area">{{ t('settings.homeArea') }}</label>
          <select
            id="member-area"
            class="input h-10 w-auto py-0 pr-8 text-sm"
            :value="state.area"
            @change="set({ area: ($event.target as HTMLSelectElement).value })"
          >
            <option value="">{{ t('communityHub.allAreas') }}</option>
            <option v-for="a in AREA_KEYS" :key="a" :value="a">{{ t(`area.${a}`) }}</option>
            <option value="other">{{ t('area.other') }}</option>
          </select>
          <label class="sr-only" for="member-group">{{ t('settings.specialties') }}</label>
          <select
            id="member-group"
            class="input h-10 w-auto py-0 pr-8 text-sm"
            :value="state.group"
            @change="set({ group: ($event.target as HTMLSelectElement).value })"
          >
            <option value="">{{ t('communityHub.allGroups') }}</option>
            <option v-for="g in GROUPS" :key="g.value" :value="g.value">
              {{ t(`species.groups.${g.value}`) }}
            </option>
          </select>
          <SearchBox
            v-model="q"
            :placeholder="t('communityHub.searchMembers')"
            class="w-full sm:w-56"
          />
        </div>
      </div>

      <div class="mt-6">
        <StateBlock
          v-if="members.isError.value"
          kind="error"
          :title="t('communityHub.membersFailed')"
          @retry="members.refetch()"
        />
        <div v-else-if="members.isPending.value" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="i in 6" :key="i" class="h-32 animate-pulse rounded-xl bg-paper-2" />
        </div>
        <StateBlock
          v-else-if="!members.data.value?.items.length"
          :title="t('communityHub.noMembers')"
        >
          <button
            v-if="filtered"
            type="button"
            class="btn btn-outline"
            @click="set({ q: '', area: '', group: '' })"
          >
            {{ t('common.clearFilters') }}
          </button>
        </StateBlock>
        <ul
          v-else
          class="grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3"
          :class="{ 'opacity-60': members.isPlaceholderData.value }"
        >
          <li v-for="m in members.data.value.items" :key="m.id">
            <NuxtLinkLocale
              :to="`/users/${m.id}`"
              class="flex h-full gap-4 rounded-xl border border-line bg-white p-4 transition hover:border-forest-300 hover:shadow-[var(--shadow-card)]"
            >
              <UserAvatar :index="m.avatarIndex" :src="m.avatarUrl" :name="m.username" :size="56" />
              <div class="min-w-0 flex-1">
                <p class="truncate font-bold">{{ m.username }}</p>
                <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                  <span v-if="m.homeArea" class="inline-flex items-center gap-0.5"
                    ><MapPinIcon class="size-3.5" />{{ t(`area.${m.homeArea}`) }}</span
                  >
                  <span v-if="m.specialties.length">{{
                    m.specialties.map((g) => t(`species.groups.${g}`)).join(t('common.listSep'))
                  }}</span>
                </p>
                <p v-if="m.bio" class="mt-1.5 line-clamp-2 text-sm text-ink-soft">{{ m.bio }}</p>
                <p class="mt-2 flex gap-4 text-xs text-muted tabular-nums">
                  <span>{{ t('communityHub.memberStats.photos', { n: m.stats.photoCount }) }}</span>
                  <span>{{
                    t('communityHub.memberStats.species', { n: m.stats.speciesCount })
                  }}</span>
                  <span>{{
                    t('communityHub.memberStats.followers', { n: m.stats.followerCount })
                  }}</span>
                </p>
              </div>
            </NuxtLinkLocale>
          </li>
        </ul>
        <Pager
          v-if="members.data.value"
          class="mt-10"
          :page="state.page"
          :total-pages="members.data.value.totalPages"
          @change="(p) => set({ page: p })"
        />
      </div>
    </div>
  </div>
</template>
