<script setup lang="ts">
import { computed } from 'vue'
import { TrophyIcon, UsersIcon, PhotoIcon } from '@heroicons/vue/24/outline'
import type { ChallengeSummary } from '~/api'
import { sized } from '~/utils/image'

/** Challenge card: cover, phase, deadline and a strip of entries (or the podium when ended). */
const props = defineProps<{ challenge: ChallengeSummary }>()
const { t } = useI18n()
const { timeUntil } = useFormat()

const deadline = computed(() => {
  const c = props.challenge
  return c.phase === 'open' ? timeUntil(c.submitEndsAt) : c.phase === 'voting' ? timeUntil(c.voteEndsAt) : c.phase === 'upcoming' ? timeUntil(c.startsAt) : null
})
const PHASE_STYLE = {
  open: 'bg-forest-600 text-white',
  voting: 'bg-ochre-500 text-white',
  upcoming: 'bg-white/90 text-ink',
  ended: 'bg-black/60 text-white'
}
const MEDAL = ['#d4a72c', '#a8b0b8', '#b87333']
</script>

<template>
  <NuxtLinkLocale :to="`/gallery/challenges/${challenge.slug}`" class="group block overflow-hidden rounded-[var(--radius-card)] border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]">
    <div class="relative aspect-[16/9] overflow-hidden bg-forest-900">
      <img :src="sized(challenge.coverUrl, 800)" alt="" :style="{ objectPosition: challenge.coverPosition }" class="size-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
      <div class="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <span class="absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-semibold" :class="PHASE_STYLE[challenge.phase]">{{ t(`challenge.phase.${challenge.phase}`) }}</span>
      <div class="absolute inset-x-0 bottom-0 p-4 text-white">
        <h3 class="font-serif text-xl font-black">{{ challenge.title }}</h3>
        <p v-if="deadline" class="mt-0.5 text-xs text-white/80">{{ t(`challenge.deadline.${challenge.phase}`, { left: deadline }) }}</p>
      </div>
    </div>
    <div class="p-4">
      <p class="line-clamp-2 text-sm text-ink-soft">{{ challenge.brief }}</p>
      <div class="mt-3 flex items-center gap-4 text-xs text-muted">
        <span class="inline-flex items-center gap-1"><PhotoIcon class="size-4" />{{ t('challenge.entries', { n: challenge.entryCount }) }}</span>
        <span class="inline-flex items-center gap-1"><UsersIcon class="size-4" />{{ t('challenge.participants', { n: challenge.participantCount }) }}</span>
      </div>
      <div v-if="challenge.preview.length" class="mt-3 flex gap-1.5">
        <div v-for="(p, i) in challenge.preview.slice(0, 4)" :key="p.entryId" class="relative aspect-square flex-1 overflow-hidden rounded-md bg-paper-2">
          <img v-if="p.url" :src="sized(p.url, 200)" alt="" class="size-full object-cover" loading="lazy" />
          <span v-if="challenge.phase === 'ended'" class="absolute top-1 left-1 grid size-5 place-items-center rounded-full text-white shadow" :style="{ backgroundColor: MEDAL[i] }">
            <TrophyIcon class="size-3" />
          </span>
        </div>
      </div>
    </div>
  </NuxtLinkLocale>
</template>
