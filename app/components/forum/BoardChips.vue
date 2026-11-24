<script setup lang="ts">
import type { ForumCategory } from '~/api'

/** Boards as one row of filters inside "討論", with polls as the last one. `active`: board key, '' (all) or 'polls'. */
defineProps<{ categories: ForumCategory[]; active: string }>()
const { t } = useI18n()
const chip = 'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition'
const on = 'bg-forest-800 text-paper'
const off = 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'
</script>

<template>
  <nav class="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0" :aria-label="t('forum.boards')">
    <NuxtLinkLocale to="/community" :class="[chip, active === '' ? on : off]">{{ t('forum.allTopics') }}</NuxtLinkLocale>
    <NuxtLinkLocale v-for="c in categories" :key="c.key" :to="`/community/c/${c.key}`" :class="[chip, active === c.key ? on : off]">
      <span class="size-2 rounded-full" :style="{ backgroundColor: c.color }" />{{ c.name }}
    </NuxtLinkLocale>
    <NuxtLinkLocale to="/community/polls" :class="[chip, active === 'polls' ? on : off]">{{ t('communityHub.polls') }}</NuxtLinkLocale>
  </nav>
</template>
