<script setup lang="ts">
defineProps<{ eyebrow?: string; title: string; description?: string }>()
</script>

<template>
  <section class="border-b border-line/70 bg-paper-2/50">
    <div class="container-page flex flex-col gap-6 py-10 sm:py-14 md:flex-row md:items-end md:justify-between">
      <div class="animate-fade-up">
        <p v-if="eyebrow" class="eyebrow">{{ eyebrow }}</p>
        <h1 class="mt-2 text-3xl font-black sm:text-4xl">{{ title }}</h1>
        <p v-if="description" class="mt-3 max-w-xl text-ink-soft">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 flex-wrap gap-2">
        <slot name="actions" />
      </div>
    </div>
  </section>
</template>
