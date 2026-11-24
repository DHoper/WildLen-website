<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'

const props = defineProps<{ page: number; totalPages: number }>()
const emit = defineEmits<{ change: [page: number] }>()
const { t } = useI18n()

/** 1 … 4 5 [6] 7 8 … 20 */
const pages = computed(() => {
  const { page, totalPages: n } = props
  const set = new Set([1, n, page - 1, page, page + 1].filter((p) => p >= 1 && p <= n))
  const sorted = [...set].sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) out.push('…')
    out.push(p)
  })
  return out
})
</script>

<template>
  <nav v-if="totalPages > 1" class="flex items-center justify-center gap-1.5" :aria-label="t('common.pagination')">
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-paper-2 disabled:opacity-30"
      :disabled="page <= 1"
      :aria-label="t('photo.prev')"
      @click="emit('change', page - 1)"
    >
      <ChevronLeftIcon class="size-5" />
    </button>
    <template v-for="(p, i) in pages" :key="i">
      <span v-if="p === '…'" class="px-1 text-muted">…</span>
      <button
        v-else
        type="button"
        class="size-10 rounded-full text-sm font-medium transition"
        :class="p === page ? 'bg-forest-800 text-paper' : 'text-ink-soft hover:bg-paper-2'"
        :aria-current="p === page ? 'page' : undefined"
        @click="emit('change', p)"
      >
        {{ p }}
      </button>
    </template>
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-paper-2 disabled:opacity-30"
      :disabled="page >= totalPages"
      :aria-label="t('photo.next')"
      @click="emit('change', page + 1)"
    >
      <ChevronRightIcon class="size-5" />
    </button>
  </nav>
</template>
