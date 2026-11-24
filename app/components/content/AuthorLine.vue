<script setup lang="ts">
import type { Author } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'

/**
 * Avatar + name + relative date. Use `:linked="false"` inside a card that is itself a
 * link — nested <a> elements are invalid HTML and break SSR hydration.
 */
withDefaults(defineProps<{ author: Author; date?: string; size?: number; edited?: boolean; linked?: boolean }>(), { size: 32, linked: true })
const { t } = useI18n()
const { timeAgo, authorName } = useFormat()
</script>

<template>
  <div class="flex min-w-0 items-center gap-2.5">
    <NuxtLinkLocale v-if="linked" :to="`/users/${author.id}`" class="shrink-0" @click.stop>
      <UserAvatar :index="author.avatarIndex" :src="author.avatarUrl" :size="size" :name="author.username" />
    </NuxtLinkLocale>
    <UserAvatar v-else :index="author.avatarIndex" :src="author.avatarUrl" :size="size" :name="author.username" />
    <div class="min-w-0 leading-tight">
      <NuxtLinkLocale v-if="linked" :to="`/users/${author.id}`" class="block truncate text-sm font-medium hover:text-forest-600" @click.stop>
        {{ authorName(author) }}
        <span v-if="author.role === 'ADMIN'" class="ml-1 rounded bg-ochre-100 px-1.5 py-px text-[10px] text-ochre-700">{{ t('common.official') }}</span>
        <span v-if="author.system" class="ml-1 rounded bg-forest-100 px-1.5 py-px text-[10px] text-forest-700">{{ t('source.systemBadge') }}</span>
      </NuxtLinkLocale>
      <span v-else class="block truncate text-sm font-medium">
        {{ authorName(author) }}
        <span v-if="author.role === 'ADMIN'" class="ml-1 rounded bg-ochre-100 px-1.5 py-px text-[10px] text-ochre-700">{{ t('common.official') }}</span>
      </span>
      <span v-if="date" class="text-xs text-muted">
        {{ timeAgo(date) }}<template v-if="edited"> · {{ t('common.edited') }}</template>
      </span>
    </div>
  </div>
</template>
