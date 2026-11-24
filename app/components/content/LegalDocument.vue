<script setup lang="ts">
export interface LegalSection {
  title: string
  body: string[]
}
/** Renders a legal document for the current locale. */
defineProps<{ title: string; updated: string; sections: LegalSection[] }>()
const { t } = useI18n()
</script>

<template>
  <div class="container-page max-w-3xl py-16">
    <h1 class="text-4xl font-black">{{ title }}</h1>
    <p class="mt-3 text-sm text-muted">{{ t('legal.updated', { date: updated }) }}</p>
    <p class="mt-6 rounded-xl border border-ochre-300 bg-ochre-100/60 px-4 py-3 text-sm text-ochre-700">{{ t('legal.draftNotice') }}</p>
    <section v-for="(s, i) in sections" :key="s.title" class="mt-10">
      <h2 class="text-xl font-bold">{{ i + 1 }}. {{ s.title }}</h2>
      <p v-for="(p, j) in s.body" :key="j" class="mt-3 leading-relaxed text-ink-soft">{{ p }}</p>
    </section>
  </div>
</template>
