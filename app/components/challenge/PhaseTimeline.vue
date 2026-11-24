<script setup lang="ts">
import { computed } from 'vue'
import type { ChallengeSummary } from '~/api'
import { fmtMonthDay } from '~/utils/datetime'

/** Start → submissions close → voting closes, with progress up to now. */
const props = withDefaults(defineProps<{ challenge: Pick<ChallengeSummary, 'startsAt' | 'submitEndsAt' | 'voteEndsAt' | 'phase'>; light?: boolean }>(), { light: false })
const { t, locale } = useI18n()
const now = useState('render-now', () => Date.now())

const s = computed(() => Date.parse(props.challenge.startsAt))
const sub = computed(() => Date.parse(props.challenge.submitEndsAt))
const end = computed(() => Date.parse(props.challenge.voteEndsAt))
// Submissions take two thirds of the bar, voting one third, regardless of real durations.
const progress = computed(() => {
  const n = now.value
  if (n <= s.value) return 0
  if (n < sub.value) return ((n - s.value) / (sub.value - s.value)) * 66.6
  if (n < end.value) return 66.6 + ((n - sub.value) / (end.value - sub.value)) * 33.4
  return 100
})
const fmt = (ms: number) => fmtMonthDay(new Date(ms), locale.value)
const marks = computed(() => [
  { key: 'start', at: s.value, pos: 0 },
  { key: 'submitEnd', at: sub.value, pos: 66.6 },
  { key: 'voteEnd', at: end.value, pos: 100 }
])
</script>

<template>
  <div>
    <div class="relative h-1.5 rounded-full" :class="light ? 'bg-white/20' : 'bg-paper-2'">
      <div class="absolute inset-y-0 left-0 rounded-full bg-ochre-500" :style="{ width: `${progress}%` }" />
      <span
        v-for="m in marks"
        :key="m.key"
        class="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2"
        :class="[now >= m.at ? 'bg-ochre-500' : light ? 'bg-forest-900' : 'bg-white', light ? 'ring-white/60' : 'ring-line']"
        :style="{ left: `${m.pos}%` }"
      />
    </div>
    <div class="mt-2 grid grid-cols-3 text-[11px]" :class="light ? 'text-white/70' : 'text-muted'">
      <span>{{ t('challenge.timeline.start') }} · {{ fmt(s) }}</span>
      <span class="text-center">{{ t('challenge.timeline.submitEnd') }} · {{ fmt(sub) }}</span>
      <span class="text-right">{{ t('challenge.timeline.voteEnd') }} · {{ fmt(end) }}</span>
    </div>
  </div>
</template>
