<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

/**
 * "Continue with Google" via Google Identity Services. Renders nothing unless
 * NUXT_PUBLIC_GOOGLE_CLIENT_ID is configured. Emits the ID token (credential);
 * the parent exchanges it with the API (sign-in, or linking in settings).
 */
const props = withDefaults(defineProps<{ text?: 'continue_with' | 'signin_with' | 'signup_with' }>(), { text: 'continue_with' })
const emit = defineEmits<{ credential: [token: string] }>()

const clientId = useRuntimeConfig().public.googleClientId as string
const { locale } = useI18n()
const host = ref<HTMLElement | null>(null)
const failed = ref(false)

interface Gsi {
  accounts: {
    id: {
      initialize: (o: Record<string, unknown>) => void
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
    }
  }
}

let loader: Promise<Gsi> | null = null
const loadGsi = () =>
  (loader ??= new Promise<Gsi>((resolve, reject) => {
    const w = window as unknown as { google?: Gsi }
    if (w.google?.accounts?.id) return resolve(w.google)
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => (w.google ? resolve(w.google) : reject(new Error('gsi')))
    s.onerror = () => {
      loader = null
      reject(new Error('gsi'))
    }
    document.head.appendChild(s)
  }))

const render = async () => {
  if (!clientId || !host.value) return
  try {
    const google = await loadGsi()
    google.accounts.id.initialize({
      client_id: clientId,
      callback: (r: { credential?: string }) => r.credential && emit('credential', r.credential),
      ux_mode: 'popup',
      use_fedcm_for_prompt: true
    })
    host.value.innerHTML = ''
    google.accounts.id.renderButton(host.value, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: props.text,
      logo_alignment: 'center',
      width: Math.min(host.value.clientWidth || 400, 400),
      locale: locale.value === 'en' ? 'en' : 'zh-TW'
    })
  } catch {
    failed.value = true
  }
}

onMounted(render)
watch(locale, render)
</script>

<template>
  <div v-if="clientId && !failed" class="flex h-11 w-full justify-center">
    <div ref="host" class="w-full max-w-[400px]" />
  </div>
</template>
