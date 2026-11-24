<script setup lang="ts">
import { CheckCircleIcon, LockClosedIcon, MapPinIcon } from '@heroicons/vue/20/solid'
import type { CommunityPostSummary } from '~/api'
import CategoryBadge from './CategoryBadge.vue'
import AvatarStack from './AvatarStack.vue'

/** One topic in the forum list. Dense, scannable, whole row clickable. */
const props = defineProps<{ topic: CommunityPostSummary; hideCategory?: boolean }>()
const { t } = useI18n()
const { shortAgo, formatDateTime, compact } = useFormat()
const { labelOf } = useTags()
const replies = computed(() => props.topic.replyCount ?? props.topic.commentCount)
const people = computed(() => [props.topic.author, ...(props.topic.participants ?? []).filter((p) => p.id !== props.topic.author.id)])
const activity = computed(() => props.topic.lastActivityAt ?? props.topic.createdAt)
const hot = computed(() => replies.value >= 5)
</script>

<template>
  <li class="group relative grid items-center gap-x-6 px-4 py-3.5 transition-colors hover:bg-paper/80 sm:px-5 md:grid-cols-[minmax(0,1fr)_6.5rem_3.5rem_3.5rem_4.5rem]">
    <div class="min-w-0">
      <h3 class="flex items-start gap-1.5 font-sans text-[0.95rem] leading-snug font-semibold tracking-normal">
        <MapPinIcon v-if="topic.pinned" class="mt-0.5 size-4 shrink-0 text-ochre-500" :aria-label="t('forum.pinned')" />
        <CheckCircleIcon v-if="topic.solved" class="mt-0.5 size-4 shrink-0 text-forest-500" :aria-label="t('forum.solved')" />
        <LockClosedIcon v-if="topic.locked" class="mt-0.5 size-4 shrink-0 text-muted" :aria-label="t('forum.locked')" />
        <!-- Stretched link: the whole row is clickable without nesting links. -->
        <NuxtLinkLocale :to="`/community/posts/${topic.id}`" class="line-clamp-2 after:absolute after:inset-0 group-hover:text-forest-700">{{ topic.title }}</NuxtLinkLocale>
      </h3>
      <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <CategoryBadge v-if="topic.category && !hideCategory" :category="topic.category" />
        <span v-if="topic.type === 'QUESTION' && !topic.solved" class="font-medium text-[#22577a]">{{ t('forum.question') }}</span>
        <span v-for="tag in topic.tags.slice(0, 3)" :key="tag">#{{ labelOf(tag) }}</span>
        <span class="md:hidden">{{ topic.author.username }} · {{ t('forum.replies') }} {{ replies }} · {{ shortAgo(activity) }}</span>
      </div>
    </div>
    <AvatarStack :users="people" :max="4" :size="24" class="hidden md:flex" />
    <p class="hidden text-center text-sm font-semibold tabular-nums md:block" :class="hot ? 'text-ochre-600' : replies ? 'text-ink' : 'text-muted'">{{ compact(replies) }}</p>
    <p class="hidden text-center text-sm text-muted tabular-nums md:block">{{ compact(topic.viewCount) }}</p>
    <time class="hidden text-right text-sm text-muted tabular-nums md:block" :datetime="activity" :title="formatDateTime(activity)">{{ shortAgo(activity) }}</time>
  </li>
</template>
