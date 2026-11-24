<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import Logo from '~/components/ui/Logo.vue'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const route = useRoute()
const auth = useAuthStore()
const { authApi } = useApi()

const status = ref<'pending' | 'ok' | 'failed'>('pending')

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : ''
  if (!token) return (status.value = 'failed')
  try {
    await authApi.verifyEmail(token)
    status.value = 'ok'
    if (auth.user) await auth.refreshUser().catch(() => undefined)
  } catch {
    status.value = 'failed'
  }
})
useHead({ title: () => t('auth.verify.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="grid min-h-dvh place-items-center bg-paper p-6">
    <div class="card w-full max-w-md p-8 text-center">
      <NuxtLinkLocale to="/" class="inline-block"><Logo size="sm" /></NuxtLinkLocale>
      <div class="mt-8">
        <p v-if="status === 'pending'" class="text-ink-soft">{{ t('auth.verify.verifying') }}</p>
        <template v-else-if="status === 'ok'">
          <CheckCircleIcon class="mx-auto size-12 text-forest-600" />
          <h1 class="mt-4 text-2xl font-black">{{ t('auth.verify.success') }}</h1>
          <p class="mt-2 text-ink-soft">{{ t('auth.verify.successHint') }}</p>
          <NuxtLinkLocale to="/gallery/new" class="btn btn-primary mt-8">{{ t('nav.shareMenu.photo') }}</NuxtLinkLocale>
        </template>
        <template v-else>
          <ExclamationTriangleIcon class="mx-auto size-12 text-rust-500" />
          <h1 class="mt-4 text-2xl font-black">{{ t('auth.verify.failed') }}</h1>
          <p class="mt-2 text-ink-soft">{{ t('auth.verify.failedHint') }}</p>
          <NuxtLinkLocale to="/login" class="btn btn-outline mt-8">{{ t('auth.signIn') }}</NuxtLinkLocale>
        </template>
      </div>
    </div>
  </div>
</template>
