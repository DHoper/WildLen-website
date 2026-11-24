<script setup lang="ts">
import { EyeIcon, HeartIcon, ChatBubbleOvalLeftIcon } from '@heroicons/vue/24/outline'
import type { ArticleSummary } from '~/api'
import TagChip from '~/components/ui/TagChip.vue'
import { sized } from '~/utils/image'

defineProps<{ article: ArticleSummary; featured?: boolean }>()
const { compact, formatDate } = useFormat()
</script>

<template>
  <NuxtLinkLocale
    :to="`/articles/${article.id}`"
    class="group flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] bg-white shadow-[var(--shadow-card)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]"
    :class="featured ? 'md:flex-row' : ''"
  >
    <div class="relative overflow-hidden bg-paper-2" :class="featured ? 'aspect-[16/10] md:aspect-auto md:w-3/5' : 'aspect-[16/10]'">
      <img :src="sized(article.coverImageUrl, featured ? 1400 : 800)" :alt="article.title" loading="lazy" class="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105" />
    </div>
    <div class="flex flex-1 flex-col p-5 sm:p-6" :class="featured ? 'md:justify-center md:p-10' : ''">
      <div class="mb-3 flex flex-wrap gap-1.5">
        <TagChip v-for="tag in article.tags.slice(0, 3)" :key="tag" :tag="tag" />
      </div>
      <h3 class="leading-snug font-bold group-hover:text-forest-600" :class="featured ? 'text-2xl sm:text-3xl' : 'text-lg'">{{ article.title }}</h3>
      <p v-if="article.subtitle" class="mt-2 line-clamp-2 text-sm text-ink-soft" :class="featured ? 'sm:text-base' : ''">{{ article.subtitle }}</p>
      <div class="mt-auto flex items-center gap-4 pt-5 text-xs text-muted">
        <span>{{ formatDate(article.publishedAt ?? article.createdAt) }}</span>
        <span class="ml-auto inline-flex items-center gap-1"><EyeIcon class="size-4" />{{ compact(article.viewCount) }}</span>
        <span class="inline-flex items-center gap-1"><HeartIcon class="size-4" />{{ compact(article.likeCount) }}</span>
        <span class="inline-flex items-center gap-1"><ChatBubbleOvalLeftIcon class="size-4" />{{ article.commentCount }}</span>
      </div>
    </div>
  </NuxtLinkLocale>
</template>
