<script setup lang="ts">
const props = defineProps<{ tag: string; active?: boolean; size?: 'sm' | 'md'; light?: boolean }>()
const { colorOf, labelOf } = useTags()
const color = computed(() => colorOf(props.tag))
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap transition"
    :class="[
      size === 'md' ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-0.5 text-xs',
      light ? 'bg-white/15 text-white ring-1 ring-white/30' : active ? 'text-white' : 'bg-white text-ink-soft ring-1 ring-line'
    ]"
    :style="active && !light ? { backgroundColor: color } : undefined"
  >
    <span v-if="!active || light" class="size-1.5 rounded-full" :style="{ backgroundColor: light ? '#fff' : color }" />
    {{ labelOf(tag) }}
  </span>
</template>
