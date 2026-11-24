<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/20/solid'

const model = defineModel<string[]>({ required: true })
const props = withDefaults(defineProps<{ max?: number }>(), { max: 8 })
const { groups } = useTags()
const { t } = useI18n()

const toggle = (tag: string) => {
  if (model.value.includes(tag)) model.value = model.value.filter((t) => t !== tag)
  else if (model.value.length < props.max) model.value = [...model.value, tag]
}
</script>

<template>
  <div class="space-y-4">
    <div v-for="g in groups" :key="g.key">
      <p class="mb-2 text-xs font-medium text-muted">{{ g.label }}</p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tag in g.tags"
          :key="tag.key"
          type="button"
          class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm transition disabled:opacity-40"
          :class="model.includes(tag.key) ? 'text-white shadow-sm' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'"
          :style="model.includes(tag.key) ? { backgroundColor: g.color } : undefined"
          :disabled="!model.includes(tag.key) && model.length >= max"
          :aria-pressed="model.includes(tag.key)"
          @click="toggle(tag.key)"
        >
          <CheckIcon v-if="model.includes(tag.key)" class="size-4" />
          {{ tag.label }}
        </button>
      </div>
    </div>
    <p class="text-xs text-muted">{{ t('common.remaining', { n: model.length, max }) }}</p>
  </div>
</template>
