<script setup lang="ts">
import { computed } from 'vue'
import { UserIcon } from '@heroicons/vue/24/solid'
import { avatarTone } from '~/utils/format'
import { sized } from '~/utils/image'

/** The member's uploaded photo (`src`), or a monogram: their initial on a tone picked by `index`. */
const props = withDefaults(defineProps<{ index: number; size?: number; name?: string; src?: string | null }>(), { size: 40, name: '', src: null })
const tone = computed(() => avatarTone(props.index))
const initial = computed(() => {
  const n = props.name.trim()
  if (!n) return ''
  const ch = Array.from(n)[0]!
  return /[a-z]/i.test(ch) ? ch.toUpperCase() : ch
})
</script>

<template>
  <img
    v-if="src"
    :src="sized(src, size * 2)"
    :alt="name || ''"
    :width="size"
    :height="size"
    loading="lazy"
    class="inline-block shrink-0 rounded-full object-cover ring-1 ring-black/5"
    :style="{ width: `${size}px`, height: `${size}px` }"
  />
  <span
    v-else
    role="img"
    :aria-label="name || undefined"
    :aria-hidden="name ? undefined : 'true'"
    class="inline-grid shrink-0 select-none place-items-center rounded-full font-semibold leading-none ring-1 ring-black/5"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px`, backgroundColor: tone.bg, color: tone.fg }"
  >
    <template v-if="initial">{{ initial }}</template>
    <UserIcon v-else class="size-1/2 opacity-70" />
  </span>
</template>
