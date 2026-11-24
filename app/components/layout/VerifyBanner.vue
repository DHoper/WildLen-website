<script setup lang="ts">
import { EnvelopeIcon } from '@heroicons/vue/24/outline'

/** Nudges signed-in users with an unverified email (publishing may require it). */
const auth = useAuthStore()
const ui = useUiStore()
const { authApi } = useApi()
const { t } = useI18n()
const sending = ref(false)

const resend = async () => {
  sending.value = true
  try {
    await authApi.resendVerification()
    ui.toast(t('auth.verify.resent'))
  } catch (err) {
    ui.toastError(err)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div v-if="auth.needsVerification" class="border-b border-ochre-300/60 bg-ochre-100/70 text-sm text-ochre-700">
    <div class="container-page flex items-center gap-3 py-2.5">
      <EnvelopeIcon class="size-5 shrink-0" />
      <p class="flex-1">{{ t('auth.verify.banner', { email: auth.user?.email }) }}</p>
      <button type="button" class="shrink-0 font-medium underline underline-offset-4 disabled:opacity-50" :disabled="sending" @click="resend">
        {{ t('auth.verify.resend') }}
      </button>
    </div>
  </div>
</template>
