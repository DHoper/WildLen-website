<script setup lang="ts">
import { computed } from 'vue'
import { CheckCircleIcon, ClockIcon, UsersIcon } from '@heroicons/vue/24/outline'
import type { Poll } from '~/api'
import AuthorLine from './AuthorLine.vue'

const props = defineProps<{ poll: Poll }>()
const { t } = useI18n()
const { timeLeft } = useFormat()

const leader = computed(() => {
  if (!props.poll.showResults || !props.poll.ballotCount) return null
  return props.poll.options.reduce((a, b) => ((b.ballotCount ?? 0) > (a.ballotCount ?? 0) ? b : a))
})
const pct = (n: number | null) => (props.poll.ballotCount ? Math.round(((n ?? 0) / props.poll.ballotCount) * 100) : 0)
</script>

<template>
  <NuxtLinkLocale :to="`/community/polls/${poll.id}`" class="card group flex flex-col p-5 transition hover:border-forest-300">
    <div class="flex items-center justify-between gap-2 text-xs">
      <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium" :class="poll.isEnded ? 'bg-paper-2 text-muted' : 'bg-forest-100 text-forest-700'">
        <ClockIcon class="size-3.5" /> {{ timeLeft(poll.endsAt) }}
      </span>
      <span v-if="poll.myOptionId" class="inline-flex items-center gap-1 text-forest-600"><CheckCircleIcon class="size-4" /> {{ t('poll.votedBadge') }}</span>
    </div>
    <h3 class="mt-4 leading-snug font-bold group-hover:text-forest-600">{{ poll.title }}</h3>

    <ul class="mt-4 space-y-1.5 text-sm">
      <li v-for="o in poll.options.slice(0, 4)" :key="o.id" class="relative overflow-hidden rounded-lg bg-paper px-3 py-1.5">
        <span
          v-if="poll.showResults && poll.ballotCount"
          class="absolute inset-y-0 left-0 transition-all"
          :class="o.id === leader?.id ? 'bg-ochre-100' : 'bg-forest-100/60'"
          :style="{ width: `${pct(o.ballotCount)}%` }"
        />
        <span class="relative flex justify-between gap-2">
          <span class="truncate">{{ o.text }}</span>
          <span v-if="poll.showResults && poll.ballotCount" class="text-xs text-muted">{{ pct(o.ballotCount) }}%</span>
        </span>
      </li>
    </ul>

    <div class="mt-auto flex items-center justify-between gap-2 pt-5">
      <AuthorLine :author="poll.author" :size="24" :linked="false" />
      <span class="inline-flex shrink-0 items-center gap-1 text-xs text-muted"><UsersIcon class="size-4" />{{ t('poll.people', { n: poll.ballotCount }) }}</span>
    </div>
  </NuxtLinkLocale>
</template>
