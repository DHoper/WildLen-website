<script setup lang="ts">
import { EyeIcon, HeartIcon, ChatBubbleOvalLeftIcon } from '@heroicons/vue/24/outline'
import type { CommunityPostSummary } from '~/api'
import AuthorLine from './AuthorLine.vue'
import TagChip from '~/components/ui/TagChip.vue'
import { sized } from '~/utils/image'

defineProps<{ post: CommunityPostSummary }>()
</script>

<template>
  <NuxtLinkLocale :to="`/community/posts/${post.id}`" class="card group flex gap-5 p-5 transition hover:border-forest-300 sm:p-6">
    <div class="min-w-0 flex-1">
      <AuthorLine :author="post.author" :date="post.createdAt" :linked="false" />
      <h3 class="mt-3 text-lg leading-snug font-bold group-hover:text-forest-600">{{ post.title }}</h3>
      <p class="mt-1.5 line-clamp-2 text-sm text-ink-soft">{{ post.excerpt }}</p>
      <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div class="flex flex-wrap gap-1.5">
          <TagChip v-for="tag in post.tags.slice(0, 3)" :key="tag" :tag="tag" />
        </div>
        <div class="ml-auto flex items-center gap-4 text-xs text-muted">
          <span class="inline-flex items-center gap-1"><EyeIcon class="size-4" />{{ post.viewCount }}</span>
          <span class="inline-flex items-center gap-1"><HeartIcon class="size-4" />{{ post.likeCount }}</span>
          <span class="inline-flex items-center gap-1"><ChatBubbleOvalLeftIcon class="size-4" />{{ post.commentCount }}</span>
        </div>
      </div>
    </div>
    <img v-if="post.coverUrl" :src="sized(post.coverUrl, 300)" alt="" loading="lazy" class="hidden size-28 shrink-0 rounded-xl object-cover sm:block" />
  </NuxtLinkLocale>
</template>
