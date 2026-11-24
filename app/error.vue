<script setup lang="ts">
import type { NuxtError } from '#app'
import AppHeader from '~/components/layout/AppHeader.vue'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const localePath = useLocalePath()
const is404 = computed(() => props.error.statusCode === 404)

useHead({ title: () => (is404.value ? t('notFound.title') : t('notFound.error')) })
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <AppHeader :overlay="false" />
    <main class="container-page flex flex-1 flex-col items-center justify-center py-20 text-center">
      <p class="font-display text-8xl font-semibold text-forest-300">{{ error.statusCode }}</p>
      <h1 class="mt-4 text-3xl font-black">{{ is404 ? t('notFound.title') : t('notFound.error') }}</h1>
      <p class="mt-3 max-w-sm text-ink-soft">{{ is404 ? t('notFound.text') : t('notFound.errorText') }}</p>
      <div class="mt-8 flex gap-3">
        <button type="button" class="btn btn-primary" @click="clearError({ redirect: localePath('/') })">{{ t('notFound.home') }}</button>
        <button type="button" class="btn btn-outline" @click="clearError({ redirect: localePath('/explore') })">{{ t('notFound.explore') }}</button>
      </div>
    </main>
  </div>
</template>
