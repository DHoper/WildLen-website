<script setup lang="ts">
import { ref } from 'vue'
import { CheckCircleIcon } from '@heroicons/vue/24/outline'
import AuthShell from '~/components/layout/AuthShell.vue'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const ui = useUiStore()
const { authApi } = useApi()

const email = ref('')
const sent = ref(false)
const loading = ref(false)

const submit = async () => {
  if (!/^\S+@\S+\.\S+$/.test(email.value.trim())) return ui.toast(t('auth.errors.email'), 'error')
  loading.value = true
  try {
    await authApi.forgotPassword(email.value.trim())
    sent.value = true
  } catch (err) {
    ui.toastError(err)
  } finally {
    loading.value = false
  }
}
useHead({ title: () => t('auth.forgotTitle'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <AuthShell image="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&q=80">
    <h1 class="text-3xl font-black">{{ t('auth.forgotTitle') }}</h1>
    <p class="mt-2 text-ink-soft">{{ t('auth.forgotDesc') }}</p>
    <div v-if="sent" class="mt-10 flex gap-3 rounded-xl bg-forest-100/70 p-4 text-sm text-forest-700">
      <CheckCircleIcon class="size-5 shrink-0" /> {{ t('auth.linkSent') }}
    </div>
    <form v-else class="mt-10 space-y-5" novalidate @submit.prevent="submit">
      <div>
        <label class="label" for="email">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" class="input" autocomplete="email" placeholder="you@example.com" />
      </div>
      <button type="submit" class="btn btn-primary w-full py-3" :disabled="loading">{{ t('auth.sendLink') }}</button>
    </form>
    <p class="mt-8 text-center text-sm"><NuxtLinkLocale to="/login" class="font-medium text-forest-600 hover:underline">{{ t('auth.backToLogin') }}</NuxtLinkLocale></p>
  </AuthShell>
</template>
