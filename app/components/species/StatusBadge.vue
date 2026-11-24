<script setup lang="ts">
import type { ConservationStatus } from '~/api'
import { STATUS_CLASS } from '~/utils/species'

withDefaults(defineProps<{ status: ConservationStatus; full?: boolean }>(), { full: false })
const { t } = useI18n()
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide"
    :class="STATUS_CLASS[status]"
    :title="t('species.statusTitle', { label: t(`species.status.${status}`), code: status })"
  >
    {{ status }}<template v-if="full"> · {{ t(`species.status.${status}`) }}</template>
  </span>
</template>
