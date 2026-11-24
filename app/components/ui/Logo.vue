<script setup lang="ts">
defineProps<{ light?: boolean; size?: 'sm' | 'md' | 'lg' }>()
</script>

<template>
  <span class="inline-flex items-center gap-2.5">
    <span
      class="grid place-items-center rounded-full"
      :class="[
        light ? 'bg-white/15 ring-1 ring-white/40' : 'bg-forest-800',
        size === 'lg' ? 'size-14' : size === 'sm' ? 'size-8' : 'size-9'
      ]"
    >
      <img src="/images/deer.png" alt="" class="w-3/5" />
    </span>
    <span
      class="font-display font-semibold tracking-[0.18em]"
      :class="[light ? 'text-white' : 'text-ink', size === 'lg' ? 'text-3xl' : 'text-xl']"
    >
      WILDLENS
    </span>
  </span>
</template>
