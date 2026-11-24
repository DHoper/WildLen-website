<script setup lang="ts">
import { CheckBadgeIcon, QuestionMarkCircleIcon } from '@heroicons/vue/24/solid'
import type { Quality } from '~/api'

/** Data-quality grade. CASUAL is shown only when `showCasual` is set. */
defineProps<{ quality?: Quality; light?: boolean; showCasual?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <span
    v-if="quality && (quality !== 'CASUAL' || showCasual)"
    class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
    :class="
      quality === 'CONFIRMED'
        ? light ? 'bg-forest-700/90 text-white' : 'bg-forest-100 text-forest-700'
        : quality === 'NEEDS_ID'
          ? light ? 'bg-ochre-500/90 text-white' : 'bg-ochre-100 text-ochre-700'
          : 'bg-paper-2 text-muted'
    "
    :title="t(`quality.hint.${quality}`)"
  >
    <CheckBadgeIcon v-if="quality === 'CONFIRMED'" class="size-3.5" />
    <QuestionMarkCircleIcon v-else-if="quality === 'NEEDS_ID'" class="size-3.5" />
    {{ t(`quality.${quality}`) }}
  </span>
</template>
