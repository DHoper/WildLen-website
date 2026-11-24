<script setup lang="ts">
import { ref, watch } from 'vue'
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/vue/24/outline'

/** Debounced search input bound with v-model. */
const model = defineModel<string>({ default: '' })
defineProps<{ placeholder?: string }>()
const { t } = useI18n()

const draft = ref(model.value)
let timer: ReturnType<typeof setTimeout> | undefined

watch(draft, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => (model.value = v.trim()), 350)
})
watch(model, (v) => {
  if (v !== draft.value.trim()) draft.value = v
})
</script>

<template>
  <label class="relative block">
    <span class="sr-only">{{ t('common.search') }}</span>
    <MagnifyingGlassIcon class="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
    <input v-model="draft" type="search" class="input rounded-full! pr-10 pl-10" :placeholder="placeholder ?? t('common.search')" />
    <button
      v-if="draft"
      type="button"
      class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted hover:bg-paper-2"
      :aria-label="t('common.clearSearch')"
      @click="draft = ''"
    >
      <XMarkIcon class="size-4" />
    </button>
  </label>
</template>
