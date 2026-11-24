<script setup lang="ts">
import { computed, resolveComponent } from 'vue'
import type { SpeciesSummary } from '~/api'
import { sized } from '~/utils/image'

/**
 * Field marks of a species next to its look-alikes, so the differences can be read side by side.
 * The first column is the species itself; the others link to their own pages.
 */
type Item = SpeciesSummary & { identification?: string | null }
const props = defineProps<{ self: Item; similar: Item[] }>()
const { t } = useI18n()
const { speciesName } = useFormat()
const Link = resolveComponent('NuxtLinkLocale')
// One row on wide screens: as many columns as cards (at most four), two on tablets.
const cols = computed(() => ['sm:grid-cols-2', ({ 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3' } as Record<number, string>)[1 + props.similar.length] ?? 'lg:grid-cols-4'])
</script>

<template>
  <div :class="cols" class="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:overflow-visible sm:px-0">
    <component
      :is="i === 0 ? 'div' : Link"
      v-for="(s, i) in [self, ...similar]"
      :key="s.id"
      v-bind="i === 0 ? {} : { to: `/species/${s.id}` }"
      class="w-64 shrink-0 snap-start overflow-hidden rounded-xl border bg-white sm:w-auto"
      :class="i === 0 ? 'border-forest-500 ring-1 ring-forest-500' : 'group border-line transition hover:border-forest-300'"
    >
      <div class="relative aspect-[4/3] bg-paper-2">
        <img v-if="s.coverUrl" :src="sized(s.coverUrl, 500)" :alt="speciesName(s)" loading="lazy" class="size-full object-cover" />
        <span v-if="i === 0" class="absolute top-2 left-2 rounded-full bg-forest-700 px-2 py-0.5 text-[11px] font-medium text-white">{{ t('species.id.thisSpecies') }}</span>
      </div>
      <div class="p-4">
        <p class="font-bold" :class="i ? 'group-hover:text-forest-600' : ''">{{ speciesName(s) }}</p>
        <p class="truncate text-xs text-muted italic">{{ s.scientificName }}</p>
        <p v-if="s.identification" class="mt-2 text-sm leading-relaxed text-ink-soft">{{ s.identification }}</p>
      </div>
    </component>
  </div>
</template>
