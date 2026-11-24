<script setup lang="ts">
import { BookmarkIcon } from '@heroicons/vue/24/outline'
import { BookmarkIcon as BookmarkSolid } from '@heroicons/vue/24/solid'
import type { ContentKind } from '~/api'

const props = defineProps<{ kind: ContentKind; id: number; saved?: boolean; compact?: boolean }>()
const { t } = useI18n()
const bm = useBookmark(
  props.kind,
  () => props.id,
  () => props.saved
)
</script>

<template>
  <button
    type="button"
    class="inline-flex items-center gap-2 rounded-full text-sm font-medium transition active:scale-95"
    :class="[
      compact ? 'p-2' : 'px-4 py-2',
      bm.saved.value ? 'bg-ochre-100 text-ochre-700' : 'bg-white text-ink-soft ring-1 ring-line hover:text-ochre-700'
    ]"
    :aria-pressed="bm.saved.value"
    :aria-label="bm.saved.value ? t('bookmark.remove') : t('bookmark.add')"
    @click="bm.toggle"
  >
    <BookmarkSolid v-if="bm.saved.value" class="size-5" />
    <BookmarkIcon v-else class="size-5" />
    <span v-if="!compact">{{ bm.saved.value ? t('bookmark.remove') : t('bookmark.add') }}</span>
  </button>
</template>
