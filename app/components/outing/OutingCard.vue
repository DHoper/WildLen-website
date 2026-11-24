<script setup lang="ts">
import { BookOpenIcon } from '@heroicons/vue/24/outline'
import type { OutingSummary } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import { sized } from '~/utils/image'
import { fmtDate } from '~/utils/datetime'

/** A field journal: cover, date (local to the outing), place, counts, author. */
defineProps<{ outing: OutingSummary }>()
const { t, locale } = useI18n()
const { authorName } = useFormat()
</script>

<template>
  <NuxtLinkLocale :to="`/outings/${outing.id}`" class="group flex gap-4 rounded-[var(--radius-card)] bg-white p-3 shadow-[var(--shadow-card)] ring-1 ring-line/60 transition hover:ring-forest-300">
    <div class="relative size-24 shrink-0 overflow-hidden rounded-xl bg-forest-100 sm:size-28">
      <img v-if="outing.cover" :src="sized(outing.cover.url, 300)" alt="" loading="lazy" class="size-full object-cover transition duration-500 group-hover:scale-105" />
      <BookOpenIcon v-else class="absolute inset-0 m-auto size-7 text-forest-500" />
    </div>
    <div class="min-w-0 flex-1 py-0.5">
      <p class="text-xs text-muted">{{ fmtDate(outing.startedAt, locale, outing.timezone) }}<template v-if="outing.place"> · {{ outing.place.name }}</template></p>
      <h3 class="mt-0.5 line-clamp-2 font-serif text-lg leading-snug font-bold group-hover:text-forest-700">{{ outing.title }}</h3>
      <p class="mt-1 text-xs text-ink-soft">{{ t('outing.counts', { obs: outing.observationCount, s: outing.speciesCount }, outing.observationCount) }}</p>
      <p class="mt-2 flex items-center gap-1.5 text-xs text-muted">
        <UserAvatar :index="outing.author.avatarIndex" :src="outing.author.avatarUrl" :name="outing.author.username" :size="18" />
        <span class="truncate">{{ authorName(outing.author) }}</span>
      </p>
    </div>
  </NuxtLinkLocale>
</template>
