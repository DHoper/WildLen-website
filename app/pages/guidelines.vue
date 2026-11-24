<script setup lang="ts">
const { t } = useI18n()
const rules = ['distance', 'noBait', 'sensitive', 'trace'] as const
usePageSeo(() => ({ title: t('footer.guidelines'), description: t('about.ethicsIntro') }))
</script>

<template>
  <div class="container-page max-w-4xl py-16">
    <p class="eyebrow">{{ t('about.ethicsEyebrow') }}</p>
    <h1 class="mt-2 text-4xl font-black">{{ t('footer.guidelines') }}</h1>
    <p class="mt-4 max-w-2xl text-lg text-ink-soft">{{ t('about.ethicsIntro') }}</p>

    <ol class="mt-12 space-y-8">
      <li v-for="(r, i) in rules" :key="r" class="flex gap-5">
        <span class="font-display text-5xl leading-none font-semibold text-ochre-500">0{{ i + 1 }}</span>
        <div>
          <h2 class="text-xl font-bold">{{ t(`about.rules.${r}.title`) }}</h2>
          <p class="mt-1.5 leading-relaxed text-ink-soft">{{ t(`about.rules.${r}.text`) }}</p>
        </div>
      </li>
    </ol>

    <div class="mt-16 rounded-[var(--radius-card)] bg-forest-800 p-8 text-paper">
      <h2 class="text-2xl font-bold">{{ t('community.rules') }}</h2>
      <ul class="mt-4 list-disc space-y-2 pl-5 text-forest-100">
        <li>{{ t('community.rule1') }}</li>
        <li>{{ t('community.rule2') }}</li>
        <li>{{ t('community.rule3') }}</li>
        <li>{{ t('report.reasons.SPAM') }} / {{ t('report.reasons.HARASSMENT') }} / {{ t('report.reasons.COPYRIGHT') }} → {{ t('report.action') }}</li>
      </ul>
    </div>
  </div>
</template>
