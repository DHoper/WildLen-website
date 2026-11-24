<script setup lang="ts">
import { computed } from 'vue'
import { boardIcon } from '~/utils/forum'

/** A board's line icon on a soft tile of the board colour. */
const props = withDefaults(defineProps<{ boardKey?: string | null; color?: string; size?: number }>(), { color: '#4f735e', size: 28 })
const icon = computed(() => boardIcon(props.boardKey))
</script>

<template>
  <span
    class="inline-grid shrink-0 place-items-center rounded-lg"
    :style="{ width: `${size}px`, height: `${size}px`, backgroundColor: `${color}17`, color }"
    aria-hidden="true"
  >
    <component :is="icon" :style="{ width: `${Math.round(size * 0.55)}px`, height: `${Math.round(size * 0.55)}px` }" />
  </span>
</template>
