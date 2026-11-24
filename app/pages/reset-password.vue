<script setup lang="ts">
import { computed, ref } from 'vue'
import { CheckIcon } from '@heroicons/vue/24/outline'
import AuthShell from '~/components/layout/AuthShell.vue'
import { ApiError } from '~/api'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const ui = useUiStore()
const route = useRoute()
const localePath = useLocalePath()
const auth = useAuthStore()
const { authApi } = useApi()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const password = ref('')
const confirm = ref('')
const error = ref(token.value ? '' : t('auth.resetInvalid'))
const loading = ref(false)
const checks = computed(() => [
  { ok: password.value.length >= 8, label: t('auth.pw.length') },
  { ok: /[A-Za-z]/.test(password.value), label: t('auth.pw.letter') },
  { ok: /\d/.test(password.value), label: t('auth.pw.digit') }
])

const submit = async () => {
  error.value = ''
  if (!checks.value.every((c) => c.ok)) return (error.value = t('auth.errors.weak'))
  if (password.value !== confirm.value) return (error.value = t('auth.errors.mismatch'))
  loading.value = true
  try {
    await authApi.resetPassword(token.value, password.value)
    auth.clearSession()
    ui.toast(t('auth.resetDone'))
    await navigateTo(localePath('/login'), { replace: true })
  } catch (err) {
    error.value = err instanceof ApiError && err.status < 500 ? t('auth.resetInvalid') : t('errors.generic')
  } finally {
    loading.value = false
  }
}
useHead({ title: () => t('auth.resetTitle'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <AuthShell image="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&q=80">
    <h1 class="text-3xl font-black">{{ t('auth.resetTitle') }}</h1>
    <form class="mt-10 space-y-5" novalidate @submit.prevent="submit">
      <div>
        <label class="label" for="password">{{ t('auth.newPassword') }}</label>
        <input id="password" v-model="password" type="password" class="input" autocomplete="new-password" :disabled="!token" />
        <ul class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <li v-for="c in checks" :key="c.label" class="flex items-center gap-1" :class="c.ok ? 'text-forest-600' : 'text-muted'"><CheckIcon class="size-3.5" :class="c.ok ? '' : 'opacity-30'" stroke-width="3" /> {{ c.label }}</li>
        </ul>
      </div>
      <div>
        <label class="label" for="confirm">{{ t('auth.confirmPassword') }}</label>
        <input id="confirm" v-model="confirm" type="password" class="input" autocomplete="new-password" :disabled="!token" />
      </div>
      <p v-if="error" role="alert" class="rounded-xl bg-rust-100 px-4 py-3 text-sm text-rust-600">{{ error }}</p>
      <button type="submit" class="btn btn-primary w-full py-3" :disabled="loading || !token">{{ t('auth.resetSubmit') }}</button>
    </form>
    <p class="mt-8 text-center text-sm"><NuxtLinkLocale to="/forgot-password" class="font-medium text-forest-600 hover:underline">{{ t('auth.forgotTitle') }}</NuxtLinkLocale></p>
  </AuthShell>
</template>
