<script setup lang="ts">
import { HeartIcon } from '@heroicons/vue/24/outline'
import { HeartIcon as HeartSolid } from '@heroicons/vue/24/solid'
import type { ContentKind } from '~/api'

const props = defineProps<{ kind: ContentKind; id: number; liked: boolean; count: number; light?: boolean }>()
const { t } = useI18n()
const like = useLike(
  props.kind,
  () => props.id,
  () => ({ liked: props.liked, count: props.count })
)
</script>

<template>
  <button
    type="button"
    class="group inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition active:scale-95"
    :class="
      like.liked.value
        ? 'bg-rust-100 text-rust-500'
        : light
          ? 'bg-white/15 text-white hover:bg-white/25'
          : 'bg-white text-ink-soft ring-1 ring-line hover:text-rust-500 hover:ring-rust-100'
    "
    :aria-pressed="like.liked.value"
    :aria-label="like.liked.value ? t('like.unlike') : t('like.like')"
    @click="like.toggle"
  >
    <HeartSolid v-if="like.liked.value" class="size-5" />
    <HeartIcon v-else class="size-5 transition group-hover:scale-110" />
    {{ like.count.value }}
  </button>
</template>
