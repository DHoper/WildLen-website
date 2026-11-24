<script setup lang="ts">
import { ref } from 'vue'
import { EyeIcon, EyeSlashIcon } from '@heroicons/vue/24/outline'
import AuthShell from '~/components/layout/AuthShell.vue'
import SocialSignIn from '~/components/auth/SocialSignIn.vue'
import { ApiError } from '~/api'

definePageMeta({ layout: 'auth', middleware: 'guest' })

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const loading = ref(false)

/** Only allow same-site relative redirects. */
const redirectTarget = () => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : localePath('/')
}

const submit = async () => {
  error.value = ''
  if (!email.value || !password.value) return (error.value = t('auth.missing'))
  loading.value = true
  try {
    await auth.login(email.value.trim(), password.value)
    ui.toast(t('auth.welcomeBack', { name: auth.user?.username }))
    await navigateTo(redirectTarget(), { replace: true })
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : t('auth.failed')
  } finally {
    loading.value = false
  }
}

useHead({ title: () => t('auth.signIn') })
</script>

<template>
  <AuthShell image="https://images.unsplash.com/photo-1474511320723-9a56873867b5?auto=format&fit=crop&q=80" :caption="t('auth.loginCaption')">
    <h1 class="text-3xl font-black">{{ t('auth.loginTitle') }}</h1>
    <p class="mt-2 text-ink-soft">{{ t('auth.loginDesc') }}</p>

    <SocialSignIn mode="login" :redirect="redirectTarget()" />

    <form class="mt-8 space-y-5" novalidate @submit.prevent="submit">
      <div>
        <label class="label" for="email">{{ t('auth.email') }}</label>
        <input id="email" v-model="email" type="email" class="input" autocomplete="email" placeholder="you@example.com" />
      </div>
      <div>
        <div class="flex items-baseline justify-between">
          <label class="label" for="password">{{ t('auth.password') }}</label>
          <NuxtLinkLocale to="/forgot-password" class="text-xs text-forest-600 hover:underline">{{ t('auth.forgot') }}</NuxtLinkLocale>
        </div>
        <div class="relative">
          <input id="password" v-model="password" :type="showPassword ? 'text' : 'password'" class="input pr-11" autocomplete="current-password" />
          <button type="button" class="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted hover:text-ink" :aria-label="showPassword ? t('auth.hidePassword') : t('auth.showPassword')" @click="showPassword = !showPassword">
            <component :is="showPassword ? EyeSlashIcon : EyeIcon" class="size-5" />
          </button>
        </div>
      </div>
      <p v-if="error" role="alert" class="rounded-xl bg-rust-100 px-4 py-3 text-sm text-rust-600">{{ error }}</p>
      <button type="submit" class="btn btn-primary w-full py-3" :disabled="loading">{{ loading ? t('auth.signingIn') : t('auth.signIn') }}</button>
    </form>

    <p class="mt-8 text-center text-sm text-ink-soft">
      {{ t('auth.noAccount') }}
      <NuxtLinkLocale :to="{ path: '/register', query: route.query }" class="font-medium text-forest-600 underline-offset-4 hover:underline">{{ t('auth.signUpFree') }}</NuxtLinkLocale>
    </p>
  </AuthShell>
</template>
