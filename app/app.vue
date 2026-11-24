<script setup lang="ts">
import ToastHost from '~/components/ui/ToastHost.vue'
import ConfirmHost from '~/components/ui/ConfirmHost.vue'

const { t } = useI18n()
// hreflang alternates, canonical link and <html lang> for the current locale.
const i18nHead = useLocaleHead()
const config = useRuntimeConfig()

useHead(() => ({
  htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang },
  link: [
    ...(i18nHead.value.link ?? []),
    {
      rel: 'stylesheet',
      // Latin faces first (Source Sans 3 / Source Serif 4 pair with Noto TC = Source Han), CJK after.
      href: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Source+Sans+3:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,700;8..60,900&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@500;700;900&display=swap'
    }
  ],
  meta: [...(i18nHead.value.meta ?? [])],
  titleTemplate: (title?: string) => (title ? `${title} · WildLens` : t('meta.defaultTitle'))
}))

useSeoMeta({
  description: () => t('meta.description'),
  ogSiteName: 'WildLens',
  ogType: 'website',
  ogImage: `${config.public.siteUrl}/og-default.jpg`,
  twitterCard: 'summary_large_image'
})
</script>

<template>
  <div>
    <a href="#main" class="sr-only z-[90] rounded-full bg-forest-800 px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
      {{ t('nav.skipToContent') }}
    </a>
    <NuxtLoadingIndicator color="#c47f2c" :height="2" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ToastHost />
    <ConfirmHost />
  </div>
</template>

<style>
.page-enter-active,
.page-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
}
</style>
