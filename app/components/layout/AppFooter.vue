<script setup lang="ts">
import Logo from '~/components/ui/Logo.vue'

const { t } = useI18n()
const year = new Date().getFullYear()
</script>

<template>
  <footer class="mt-24 bg-forest-900 text-forest-100">
    <div class="container-page grid gap-10 py-14 md:grid-cols-[1.5fr_1fr_1fr]">
      <div>
        <Logo light />
        <p class="mt-4 max-w-sm text-sm leading-relaxed text-forest-300" v-html="t('footer.intro')" />
      </div>
      <div>
        <p class="eyebrow mb-4 text-ochre-300">{{ t('footer.explore') }}</p>
        <ul class="space-y-2 text-sm">
          <li><NuxtLinkLocale to="/articles" class="hover:text-white">{{ t('footer.featured') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/explore" class="hover:text-white">{{ t('footer.map') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/species" class="hover:text-white">{{ t('footer.guide') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/gallery" class="hover:text-white">{{ t('footer.gallery') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/gallery/challenges" class="hover:text-white">{{ t('footer.challenges') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/trips" class="hover:text-white">{{ t('footer.trips') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/community" class="hover:text-white">{{ t('footer.community') }}</NuxtLinkLocale></li>
        </ul>
      </div>
      <div>
        <p class="eyebrow mb-4 text-ochre-300">{{ t('footer.about') }}</p>
        <ul class="space-y-2 text-sm">
          <li><NuxtLinkLocale to="/about" class="hover:text-white">{{ t('footer.aboutUs') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/guidelines" class="hover:text-white">{{ t('footer.guidelines') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/terms" class="hover:text-white">{{ t('footer.terms') }}</NuxtLinkLocale></li>
          <li><NuxtLinkLocale to="/privacy" class="hover:text-white">{{ t('footer.privacy') }}</NuxtLinkLocale></li>
        </ul>
      </div>
    </div>
    <div class="border-t border-white/10">
      <p class="container-page py-5 text-xs text-forest-300">{{ t('footer.rights', { year }) }}</p>
    </div>
  </footer>
</template>
