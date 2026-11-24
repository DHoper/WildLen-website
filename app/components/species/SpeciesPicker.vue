<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { MagnifyingGlassIcon, ShieldExclamationIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { SpeciesRef } from '~/api'
import StatusBadge from './StatusBadge.vue'

/** Autocomplete for tagging a photo with a species (optional). */
const model = defineModel<(SpeciesRef & { englishName?: string | null }) | null>({ default: null })
const { speciesApi } = useApi()
const { t } = useI18n()
const { speciesName } = useFormat()

const el = ref<HTMLElement | null>(null)
const query = ref('')
const debounced = ref('')
const open = ref(false)
const active = ref(0)
let debounceTimer: ReturnType<typeof setTimeout> | undefined
watch(query, (q) => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => (debounced.value = q.trim()), 250)
  open.value = true
  active.value = 0
})
useClickOutside(el, () => (open.value = false))

const results = useQuery({
  queryKey: computed(() => ['species', 'search', debounced.value]),
  queryFn: () => speciesApi.list({ q: debounced.value, pageSize: 8, sort: debounced.value ? 'name' : 'popular' }),
  staleTime: 60_000
})
const items = computed(() => results.data.value?.items ?? [])

const choose = (s: SpeciesRef) => {
  model.value = s
  query.value = ''
  open.value = false
}
const onKey = (e: KeyboardEvent) => {
  if (!open.value || !items.value.length) return
  if (e.key === 'ArrowDown') active.value = (active.value + 1) % items.value.length
  else if (e.key === 'ArrowUp') active.value = (active.value - 1 + items.value.length) % items.value.length
  else if (e.key === 'Enter') choose(items.value[active.value]!)
  else return
  e.preventDefault()
}
</script>

<template>
  <div ref="el" class="relative">
    <div v-if="model" class="flex items-center gap-3 rounded-xl border border-forest-300 bg-forest-100/40 px-4 py-3">
      <StatusBadge :status="model.status" full />
      <div class="min-w-0 flex-1">
        <p class="font-medium">{{ speciesName(model) }}</p>
        <p class="truncate text-xs text-muted italic">{{ model.scientificName }} · {{ t(`species.groups.${model.group}`) }}</p>
      </div>
      <button type="button" class="rounded-full p-1.5 text-muted hover:bg-white" :aria-label="t('species.picker.remove')" @click="model = null">
        <XMarkIcon class="size-5" />
      </button>
    </div>
    <template v-else>
      <MagnifyingGlassIcon class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
      <input
        v-model="query"
        type="search"
        class="input pl-10"
        :placeholder="t('species.picker.placeholder')"
        role="combobox"
        :aria-expanded="open"
        @focus="open = true"
        @keydown="onKey"
      />
      <ul v-if="open && items.length" class="card absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto p-1" role="listbox">
        <li v-for="(s, i) in items" :key="s.id" role="option" :aria-selected="i === active">
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left"
            :class="i === active ? 'bg-paper' : 'hover:bg-paper'"
            @mouseenter="active = i"
            @click="choose(s)"
          >
            <StatusBadge :status="s.status" />
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium">{{ speciesName(s) }}</span>
              <span class="block truncate text-xs text-muted italic">{{ s.scientificName }}</span>
            </span>
            <ShieldExclamationIcon v-if="s.sensitive" class="size-4 shrink-0 text-ochre-600" :title="t('species.picker.sensitive')" />
          </button>
        </li>
      </ul>
      <p v-else-if="open && debounced && !results.isFetching.value" class="card absolute inset-x-0 top-full z-30 mt-1 p-4 text-sm text-muted">
        {{ t('species.picker.notFound', { q: debounced }) }}
      </p>
    </template>
  </div>
</template>
