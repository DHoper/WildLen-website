<script setup lang="ts">
import {
  CameraIcon, BookOpenIcon, SunIcon, MagnifyingGlassCircleIcon, TrophyIcon, MapIcon, ShieldCheckIcon
} from '@heroicons/vue/24/outline'
import QualityBadge from '~/components/content/QualityBadge.vue'
import { sized } from '~/utils/image'

const { t } = useI18n()
const features = [
  { key: 'record', icon: CameraIcon, to: '/gallery/new' },
  { key: 'guide', icon: BookOpenIcon, to: '/species' },
  { key: 'light', icon: SunIcon, to: { path: '/explore', query: { tab: 'scout' } } },
  { key: 'community', icon: MagnifyingGlassCircleIcon, to: { path: '/gallery', query: { view: 'needs-id' } } },
  { key: 'challenges', icon: TrophyIcon, to: '/gallery/challenges' },
  { key: 'trips', icon: MapIcon, to: '/trips' }
]
const RULES = ['distance', 'noBait', 'sensitive', 'trace'] as const
const GRADES = ['CONFIRMED', 'NEEDS_ID', 'CASUAL'] as const
usePageSeo(() => ({ title: t('footer.aboutUs'), description: t('about.intro') }))
</script>

<template>
  <div>
    <section class="relative overflow-hidden bg-forest-900 text-paper">
      <img :src="sized('https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&q=80', 1800)" alt="" class="absolute inset-0 size-full object-cover opacity-25" />
      <div class="container-page relative py-20 sm:py-24">
        <p class="eyebrow text-ochre-300">{{ t('about.eyebrow') }}</p>
        <h1 class="mt-3 text-4xl font-black sm:text-5xl">{{ t('about.title') }}</h1>
        <p class="mt-5 max-w-2xl text-lg leading-relaxed text-forest-100">{{ t('about.intro') }}</p>
      </div>
    </section>

    <!-- Features -->
    <section class="container-page py-16">
      <h2 class="text-2xl font-black sm:text-3xl">{{ t('about.featuresTitle') }}</h2>
      <div class="mt-8 grid gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLinkLocale v-for="f in features" :key="f.key" :to="f.to" class="group flex gap-4 bg-white p-6 transition-colors hover:bg-paper">
          <component :is="f.icon" class="mt-0.5 size-6 shrink-0 text-forest-600" />
          <span>
            <span class="block font-bold group-hover:text-forest-700">{{ t(`about.features.${f.key}.title`) }}</span>
            <span class="mt-1.5 block text-sm leading-relaxed text-ink-soft">{{ t(`about.features.${f.key}.text`) }}</span>
          </span>
        </NuxtLinkLocale>
      </div>
    </section>

    <!-- Field ethics -->
    <section class="bg-paper-2/60 py-16">
      <div class="container-page grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <p class="eyebrow">{{ t('about.ethicsEyebrow') }}</p>
          <h2 class="mt-2 text-2xl font-black sm:text-3xl">{{ t('about.ethicsTitle') }}</h2>
          <p class="mt-3 text-ink-soft">{{ t('about.ethicsIntro') }}</p>
          <NuxtLinkLocale to="/guidelines" class="btn btn-outline mt-6">{{ t('footer.guidelines') }}</NuxtLinkLocale>
        </div>
        <ol class="grid gap-x-8 gap-y-6 sm:grid-cols-2">
          <li v-for="r in RULES" :key="r" class="border-t-2 border-forest-700 pt-4">
            <h3 class="font-bold">{{ t(`about.rules.${r}.title`) }}</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-ink-soft">{{ t(`about.rules.${r}.text`) }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Data quality + location privacy -->
    <section class="container-page grid gap-12 py-16 lg:grid-cols-2">
      <div>
        <h2 class="text-2xl font-black">{{ t('about.qualityTitle') }}</h2>
        <p class="mt-3 text-ink-soft">{{ t('about.qualityIntro') }}</p>
        <dl class="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
          <div v-for="g in GRADES" :key="g" class="flex items-start gap-4 p-4">
            <dt class="w-28 shrink-0"><QualityBadge :quality="g" show-casual /></dt>
            <dd class="text-sm text-ink-soft">{{ t(`quality.hint.${g}`) }}</dd>
          </div>
        </dl>
      </div>
      <div>
        <h2 class="flex items-center gap-2 text-2xl font-black"><ShieldCheckIcon class="size-6 text-forest-600" />{{ t('about.privacyTitle') }}</h2>
        <p class="mt-3 leading-relaxed text-ink-soft">{{ t('about.privacyText') }}</p>
        <dl class="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
          <div v-for="p in ['EXACT', 'APPROX', 'HIDDEN']" :key="p" class="p-4">
            <dt class="text-sm font-semibold">{{ t(`precision.${p}.label`) }}</dt>
            <dd class="mt-0.5 text-sm text-ink-soft">{{ t(`precision.${p}.hint`) }}</dd>
          </div>
        </dl>
      </div>
    </section>
  </div>
</template>
