<script setup lang="ts">
import type { SpeciesRef } from '~/api'
import StatusBadge from './StatusBadge.vue'

/** Clickable species label: name + scientific name + conservation status. */
defineProps<{ species: SpeciesRef & { englishName?: string | null }; light?: boolean }>()
const { speciesName } = useFormat()
</script>

<template>
  <NuxtLinkLocale
    :to="`/species/${species.id}`"
    class="group inline-flex max-w-full items-center gap-2 rounded-full py-1 pr-3 pl-1 transition"
    :class="light ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-forest-100/70 text-forest-800 hover:bg-forest-100'"
    @click.stop
  >
    <StatusBadge :status="species.status" />
    <span class="truncate text-sm font-medium">{{ speciesName(species) }}</span>
    <span class="hidden truncate text-xs italic opacity-70 sm:inline">{{ species.scientificName }}</span>
  </NuxtLinkLocale>
</template>
