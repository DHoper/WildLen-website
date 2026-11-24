<script setup lang="ts">
import { ref } from 'vue'
import type { Locale } from '~/api'
import { ApiError } from '~/api'
import GoogleSignIn from './GoogleSignIn.vue'

/** Third-party sign-in block shown above the e-mail form on /login and /register. */
const props = defineProps<{ redirect: string; mode: 'login' | 'register' }>()

const auth = useAuthStore()
const ui = useUiStore()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const enabled = !!useRuntimeConfig().public.googleClientId
const busy = ref(false)
const error = ref('')

const onCredential = async (credential: string) => {
  busy.value = true
  error.value = ''
  try {
    const created = await auth.loginWithGoogle(credential, locale.value as Locale)
    if (created) {
      ui.toast(t('auth.welcome', { name: auth.user?.username }))
      // New accounts: let them pick a display name and interests first.
      await navigateTo(localePath({ path: '/settings', query: { welcome: '1' } }), { replace: true })
    } else {
      ui.toast(t('auth.welcomeBack', { name: auth.user?.username }))
      await navigateTo(props.redirect, { replace: true })
    }
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : t('auth.failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="enabled" class="mt-8">
    <div :class="{ 'pointer-events-none opacity-60': busy }">
      <GoogleSignIn :text="mode === 'register' ? 'signup_with' : 'continue_with'" @credential="onCredential" />
    </div>
    <p v-if="error" role="alert" class="mt-3 rounded-xl bg-rust-100 px-4 py-3 text-sm text-rust-600">{{ error }}</p>
    <div class="mt-8 flex items-center gap-4 text-xs text-muted" aria-hidden="true">
      <span class="h-px flex-1 bg-line" />{{ t('auth.orEmail') }}<span class="h-px flex-1 bg-line" />
    </div>
  </div>
</template>
