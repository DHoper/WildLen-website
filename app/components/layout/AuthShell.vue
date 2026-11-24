<script setup lang="ts">
import Logo from '@/components/ui/Logo.vue'
import { sized } from '~/utils/image'
const { t } = useI18n()

/** `caption`: where / what the side photo shows (omit when unknown). */
defineProps<{ image: string; caption?: string }>()
</script>

<template>
  <div class="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
    <div class="flex flex-col px-6 py-8 sm:px-12">
      <NuxtLinkLocale to="/" class="self-start" :aria-label="t('nav.home')"><Logo size="sm" /></NuxtLinkLocale>
      <div class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
        <slot />
      </div>
    </div>
    <div class="relative hidden overflow-hidden bg-forest-900 lg:block">
      <img :src="sized(image, 1600)" alt="" class="absolute inset-0 size-full object-cover" />
      <div class="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/20 to-transparent" />
      <div class="absolute inset-x-0 bottom-0 p-12 text-white">
        <p v-if="caption" class="text-sm text-white/75">{{ caption }}</p>
      </div>
    </div>
  </div>
</template>
