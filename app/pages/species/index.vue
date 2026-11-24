<script setup lang="ts">
import { computed } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { CameraIcon, ShieldExclamationIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { SpeciesGroup } from '~/api'
import PageHeader from '~/components/ui/PageHeader.vue'
import SearchBox from '~/components/ui/SearchBox.vue'
import Pager from '~/components/ui/Pager.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import StatusBadge from '~/components/species/StatusBadge.vue'
import { GROUPS } from '~/utils/species'
import { sized } from '~/utils/image'

const { t } = useI18n()
const { speciesName } = useFormat()
const { speciesApi } = useApi()
const { state, set } = useRouteQuery({ q: '', group: '', family: '', sort: 'popular', page: 1 })

const query = useQuery({
  queryKey: computed(() => ['species', 'list', state.value]),
  queryFn: () =>
    speciesApi.list({ q: state.value.q, group: state.value.group as SpeciesGroup | '', family: state.value.family || undefined, sort: state.value.sort as 'popular' | 'name', page: state.value.page, pageSize: 24 }),
  placeholderData: keepPreviousData
})
// Families of the chosen group, grouped by order for the picker.
const families = useQuery({
  queryKey: computed(() => ['species', 'families', state.value.group]),
  queryFn: () => speciesApi.families(state.value.group as SpeciesGroup | '')
})
useServerPrefetch(query, families)
const byOrder = computed(() => {
  const m = new Map<string, { order: string; items: NonNullable<typeof families.data.value> }>()
  for (const f of families.data.value ?? []) {
    const key = f.order?.scientificName ?? ''
    if (!m.has(key)) m.set(key, { order: f.order ? `${f.order.name}${f.order.name !== f.order.scientificName ? ` · ${f.order.scientificName}` : ''}` : '—', items: [] })
    m.get(key)!.items.push(f)
  }
  return [...m.values()]
})
const activeFamily = computed(() => families.data.value?.find((f) => f.family.scientificName === state.value.family) ?? null)
// A family belongs to one group: choosing another group clears it.
const setGroup = (g: string) => set({ group: g, family: '' })
const q = computed({ get: () => state.value.q, set: (v: string) => set({ q: v }) })
usePageSeo(() => ({ title: t('species.title'), description: t('species.desc') }))
</script>

<template>
  <div>
    <PageHeader :eyebrow="t('species.eyebrow')" :title="t('species.title')" :description="t('species.desc')" />
    <div class="container-page py-10">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center">
        <SearchBox v-model="q" :placeholder="t('species.searchPlaceholder')" class="lg:w-80" />
        <div class="flex gap-1 rounded-full bg-paper-2 p-1 lg:ml-auto">
          <button type="button" class="tab" :class="{ 'tab-active': state.sort === 'popular' }" @click="set({ sort: 'popular' })">{{ t('species.sortPopular') }}</button>
          <button type="button" class="tab" :class="{ 'tab-active': state.sort === 'name' }" @click="set({ sort: 'name' })">{{ t('species.sortName') }}</button>
        </div>
      </div>
      <div class="scrollbar-none -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 py-1">
        <button type="button" class="shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition" :class="!state.group ? 'bg-forest-800 text-paper' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'" @click="setGroup('')">
          {{ t('common.all') }}
        </button>
        <button
          v-for="g in GROUPS"
          :key="g.value"
          type="button"
          class="shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition"
          :class="state.group === g.value ? 'bg-forest-800 text-paper' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'"
          @click="setGroup(state.group === g.value ? '' : g.value)"
        >
          {{ g.emoji }} {{ t(`species.groups.${g.value}`) }}
        </button>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-3">
        <label class="sr-only" for="family">{{ t('species.family.label') }}</label>
        <select id="family" class="input h-10 py-0 text-sm sm:w-72" :value="state.family" @change="set({ family: ($event.target as HTMLSelectElement).value })">
          <option value="">{{ t('species.family.all') }}</option>
          <optgroup v-for="o in byOrder" :key="o.order" :label="o.order">
            <option v-for="f in o.items" :key="f.family.scientificName" :value="f.family.scientificName">{{ f.family.name }}{{ f.family.name !== f.family.scientificName ? ` · ${f.family.scientificName}` : '' }} ({{ f.speciesCount }})</option>
          </optgroup>
        </select>
        <button v-if="activeFamily" type="button" class="inline-flex items-center gap-1 text-sm text-muted hover:text-ink" @click="set({ family: '' })"><XMarkIcon class="size-4" />{{ t('species.family.clear') }}</button>
      </div>

      <div class="mt-8">
        <StateBlock v-if="query.isError.value" kind="error" :title="t('species.loadFailed')" @retry="query.refetch()" />
        <div v-else-if="query.isLoading.value" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <div v-for="i in 8" :key="i" class="aspect-[4/5] animate-pulse rounded-[var(--radius-card)] bg-paper-2" />
        </div>
        <StateBlock v-else-if="!query.data.value?.items.length" :title="t('species.noMatch')" :message="t('species.noMatchHint')" />
        <template v-else>
          <div class="grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-4" :class="{ 'opacity-60': query.isPlaceholderData.value }">
            <NuxtLinkLocale
              v-for="s in query.data.value.items"
              :key="s.id"
              :to="`/species/${s.id}`"
              class="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-[var(--radius-card)] bg-forest-800 shadow-[var(--shadow-card)]"
            >
              <img v-if="s.coverUrl" :src="sized(s.coverUrl, 600)" :alt="speciesName(s)" loading="lazy" class="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105" />
              <div v-else class="absolute inset-0 grid place-items-center"><img src="/images/deer.png" alt="" class="w-16 opacity-20" /></div>
              <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <div class="absolute top-3 left-3 flex gap-1.5">
                <StatusBadge :status="s.status" />
                <span v-if="s.sensitive" class="inline-flex items-center rounded-full bg-black/40 px-1.5 text-white" :title="t('species.sensitiveTip')"><ShieldExclamationIcon class="size-3.5" /></span>
              </div>
              <div class="relative p-4 text-white">
                <h3 class="font-serif text-lg font-bold">{{ speciesName(s) }}</h3>
                <p class="truncate text-xs text-white/70 italic">{{ s.scientificName }}</p>
                <p v-if="s.family" class="mt-0.5 truncate text-[11px] text-white/60">{{ s.family.name }}</p>
                <p class="mt-2 inline-flex items-center gap-1 text-xs text-white/80"><CameraIcon class="size-3.5" />{{ t('species.records', { n: s.photoCount }) }}</p>
              </div>
            </NuxtLinkLocale>
          </div>
          <Pager class="mt-10" :page="state.page" :total-pages="query.data.value.totalPages" @change="(p) => set({ page: p })" />
        </template>
      </div>
    </div>
  </div>
</template>
