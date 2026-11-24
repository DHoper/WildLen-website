<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { MapPinIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { PlaceRef } from '~/api'

/**
 * Attach an observation to a curated place. Places containing the picked coordinates are
 * suggested; otherwise search by name. Leaving it empty keeps the free-text location.
 */
export type PlaceOption = Pick<PlaceRef, 'id' | 'slug' | 'name'> & { latitude?: number; longitude?: number }
const props = defineProps<{ lat: number | null; lng: number | null }>()
const model = defineModel<PlaceOption | null>({ default: null })
const { t } = useI18n()
const { placeApi } = useApi()

const all = useQuery({ queryKey: ['places', 'all'], queryFn: () => placeApi.list(), staleTime: 5 * 60_000 })
const point = computed(() => (props.lat !== null && props.lng !== null ? { lat: Math.round(props.lat * 1e4) / 1e4, lng: Math.round(props.lng * 1e4) / 1e4 } : null))
const match = useQuery({
  queryKey: computed(() => ['places', 'match', point.value]),
  queryFn: () => placeApi.match(point.value!.lat, point.value!.lng),
  enabled: computed(() => !!point.value)
})
const inside = computed(() => (match.data.value?.inside ?? []).filter((p) => p.status === 'CURATED'))
const nearby = computed(() => (match.data.value?.nearby ?? []).filter((p) => p.status === 'CURATED').slice(0, 3))

const q = ref('')
const open = ref(false)
const results = computed(() => {
  const s = q.value.trim().toLowerCase()
  if (!s) return []
  return (all.data.value ?? []).filter((p) => p.name.toLowerCase().includes(s) || p.slug.includes(s) || (p.region ?? '').toLowerCase().includes(s)).slice(0, 8)
})
const pick = (p: PlaceOption) => {
  model.value = { id: p.id, slug: p.slug, name: p.name, latitude: p.latitude, longitude: p.longitude }
  q.value = ''
  open.value = false
}
/** The single place containing the point is the highlighted suggestion. */
const suggested = ref<number | null>(null)
watch(inside, (list) => (suggested.value = !model.value && list.length === 1 ? list[0]!.id : null))
</script>

<template>
  <div class="space-y-2">
    <div v-if="model" class="flex items-center gap-3 rounded-xl border border-forest-300 bg-forest-100/50 px-4 py-3 text-sm">
      <MapPinIcon class="size-5 shrink-0 text-forest-600" />
      <span class="min-w-0 flex-1"><b class="block truncate">{{ model.name }}</b><span class="text-xs text-ink-soft">{{ t('placePicker.attached') }}</span></span>
      <button type="button" class="rounded-full p-1 text-muted hover:bg-white hover:text-ink" :aria-label="t('common.remove')" @click="model = null"><XMarkIcon class="size-4" /></button>
    </div>
    <template v-else>
      <div v-if="inside.length" class="rounded-xl bg-forest-100/60 px-4 py-3 text-sm">
        <p v-for="p in inside" :key="p.id" class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ t('placePicker.inside', { name: p.name }) }}</span>
          <button type="button" class="btn btn-primary btn-sm" :class="suggested === p.id ? '' : 'btn-outline'" @click="pick(p)">{{ t('placePicker.use') }}</button>
        </p>
      </div>
      <p v-else-if="nearby.length" class="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
        {{ t('placePicker.nearby') }}
        <button v-for="p in nearby" :key="p.id" type="button" class="rounded-full bg-white px-2.5 py-1 ring-1 ring-line hover:ring-forest-300" @click="pick(p)">{{ p.name }} · {{ t('place.distance', { n: p.distanceKm }) }}</button>
      </p>
      <div class="relative">
        <input
          v-model="q"
          type="search"
          class="input"
          :placeholder="t('placePicker.search')"
          :aria-label="t('placePicker.search')"
          role="combobox"
          :aria-expanded="open && results.length > 0"
          @focus="open = true"
          @blur="open = false"
        />
        <ul v-if="open && results.length" class="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl bg-white py-1 shadow-lg ring-1 ring-line" role="listbox">
          <li v-for="p in results" :key="p.id" role="option" :aria-selected="false">
            <button type="button" class="flex w-full flex-col px-4 py-2 text-left hover:bg-paper-2" @mousedown.prevent="pick(p)">
              <span class="font-medium">{{ p.name }}</span>
              <span class="text-xs text-muted">{{ p.region }} · {{ t(`area.${p.area}`) }}</span>
            </button>
          </li>
        </ul>
      </div>
      <p class="text-xs text-muted">{{ t('placePicker.hint') }}</p>
    </template>
  </div>
</template>
