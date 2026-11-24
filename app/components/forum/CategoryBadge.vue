<script setup lang="ts">
import type { ForumCategoryRef } from '~/api'

/** Board label: a colour square and the board name. */
defineProps<{ category: ForumCategoryRef; size?: 'sm' | 'md' }>()
</script>

<template>
  <NuxtLinkLocale
    :to="`/community/c/${category.key}`"
    class="relative z-[1] inline-flex shrink-0 items-center gap-1.5 font-medium text-ink-soft hover:text-ink"
    :class="size === 'md' ? 'text-sm' : 'text-xs'"
  >
    <span class="size-2.5 rounded-[3px]" :style="{ backgroundColor: category.color }" aria-hidden="true" />{{ category.name }}
  </NuxtLinkLocale>
</template>
