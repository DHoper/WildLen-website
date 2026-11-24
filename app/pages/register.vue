<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ArrowLeftIcon, CheckIcon } from '@heroicons/vue/24/outline'
import AuthShell from '~/components/layout/AuthShell.vue'
import SocialSignIn from '~/components/auth/SocialSignIn.vue'
import TagPicker from '~/components/form/TagPicker.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import { ApiError, type Locale } from '~/api'
import { AVATAR_COUNT } from '~/utils/format'

definePageMeta({ layout: 'auth', middleware: 'guest' })

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { authApi } = useApi()

const step = ref(0)
const loading = ref(false)
const form = reactive({
  email: '',
  username: '',
  password: '',
  confirm: '',
  avatarIndex: 1,
  interests: [] as string[],
  agree: false
})
onMounted(() => (form.avatarIndex = Math.floor(Math.random() * AVATAR_COUNT) + 1))
const errors = reactive<Record<string, string>>({})

const passwordChecks = computed(() => [
  { ok: form.password.length >= 8, label: t('auth.pw.length') },
  { ok: /[A-Za-z]/.test(form.password), label: t('auth.pw.letter') },
  { ok: /\d/.test(form.password), label: t('auth.pw.digit') }
])

const validateStep = async () => {
  for (const k of Object.keys(errors)) Reflect.deleteProperty(errors, k)
  if (step.value === 0) {
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = t('auth.errors.email')
    if (len(form.username) < 2 || len(form.username) > 20) errors.username = t('auth.errors.username')
    if (!errors.email) {
      try {
        const { available } = await authApi.emailAvailable(form.email.trim())
        if (!available) errors.email = t('auth.errors.emailTaken')
      } catch (err) {
        ui.toastError(err)
        return false
      }
    }
  } else if (step.value === 1) {
    if (!passwordChecks.value.every((c) => c.ok)) errors.password = t('auth.errors.weak')
    if (form.password !== form.confirm) errors.confirm = t('auth.errors.mismatch')
  }
  return Object.keys(errors).length === 0
}

const next = async () => {
  loading.value = true
  const ok = await validateStep()
  loading.value = false
  if (ok) step.value++
}

const redirectTarget = () => {
  const r = route.query.redirect
  return typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') ? r : localePath('/')
}

const submit = async () => {
  if (!form.agree) return (errors.agree = t('auth.mustAgree'))
  loading.value = true
  try {
    await auth.register({
      email: form.email.trim(),
      username: form.username.trim(),
      password: form.password,
      avatarIndex: form.avatarIndex,
      interests: form.interests,
      locale: locale.value as Locale
    })
    ui.toast(t('auth.welcome', { name: form.username }))
    if (auth.needsVerification) ui.toast(t('auth.verifySent', { email: form.email }), 'info')
    await navigateTo(redirectTarget(), { replace: true })
  } catch (err) {
    ui.toastError(err)
    if (err instanceof ApiError && err.status === 409) step.value = 0
  } finally {
    loading.value = false
  }
}

const steps = computed(() => [t('auth.steps.account'), t('auth.steps.password'), t('auth.steps.profile')])
useHead({ title: () => t('auth.registerTitle') })
</script>

<template>
  <AuthShell image="https://images.unsplash.com/photo-1444464666168-49d633b86797?auto=format&fit=crop&q=80" :caption="t('auth.registerCaption')">
    <h1 class="text-3xl font-black">{{ t('auth.registerTitle') }}</h1>
    <p class="mt-2 text-ink-soft">{{ t('auth.registerDesc') }}</p>

    <SocialSignIn v-if="step === 0" mode="register" :redirect="redirectTarget()" />

    <ol class="mt-8 flex items-center gap-2" :aria-label="t('auth.stepsLabel')">
      <li v-for="(s, i) in steps" :key="s" class="flex flex-1 items-center gap-2" :aria-current="i === step ? 'step' : undefined">
        <span class="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition" :class="i < step ? 'bg-forest-600 text-white' : i === step ? 'bg-ochre-500 text-white' : 'bg-paper-2 text-muted'">
          <CheckIcon v-if="i < step" class="size-4" stroke-width="3" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <span class="text-sm whitespace-nowrap" :class="i === step ? 'font-medium' : 'text-muted'">{{ s }}</span>
        <span v-if="i < steps.length - 1" class="h-px flex-1 bg-line" />
      </li>
    </ol>

    <form class="mt-8" novalidate @submit.prevent="step < 2 ? next() : submit()">
      <Transition name="step" mode="out-in">
        <div v-if="step === 0" key="0" class="space-y-5">
          <div>
            <label class="label" for="email">{{ t('auth.email') }}</label>
            <input id="email" v-model="form.email" type="email" class="input" :class="{ 'input-error': errors.email }" autocomplete="email" placeholder="you@example.com" />
            <p v-if="errors.email" class="field-error">{{ errors.email }}</p>
          </div>
          <div>
            <label class="label" for="username">{{ t('auth.displayName') }}</label>
            <input id="username" v-model="form.username" class="input" :class="{ 'input-error': errors.username }" maxlength="20" autocomplete="nickname" :placeholder="t('auth.displayNamePlaceholder')" />
            <p v-if="errors.username" class="field-error">{{ errors.username }}</p>
          </div>
        </div>
        <div v-else-if="step === 1" key="1" class="space-y-5">
          <div>
            <label class="label" for="password">{{ t('auth.password') }}</label>
            <input id="password" v-model="form.password" type="password" class="input" :class="{ 'input-error': errors.password }" autocomplete="new-password" />
            <ul class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <li v-for="c in passwordChecks" :key="c.label" class="flex items-center gap-1" :class="c.ok ? 'text-forest-600' : 'text-muted'">
                <CheckIcon class="size-3.5" :class="c.ok ? '' : 'opacity-30'" stroke-width="3" /> {{ c.label }}
              </li>
            </ul>
          </div>
          <div>
            <label class="label" for="confirm">{{ t('auth.confirmPassword') }}</label>
            <input id="confirm" v-model="form.confirm" type="password" class="input" :class="{ 'input-error': errors.confirm }" autocomplete="new-password" />
            <p v-if="errors.confirm" class="field-error">{{ errors.confirm }}</p>
          </div>
        </div>
        <div v-else key="2" class="space-y-7">
          <div>
            <span class="label">{{ t('auth.avatar') }}</span>
            <div class="grid grid-cols-6 gap-2">
              <button
                v-for="i in AVATAR_COUNT"
                :key="i"
                type="button"
                class="rounded-full p-0.5 ring-2 transition"
                :class="form.avatarIndex === i ? 'ring-ochre-500' : 'ring-transparent hover:ring-line'"
                :aria-label="t('auth.avatarN', { n: i })"
                :aria-pressed="form.avatarIndex === i"
                @click="form.avatarIndex = i"
              >
                <UserAvatar :index="i" :name="form.username" :size="48" class="ring-0!" />
              </button>
            </div>
          </div>
          <div>
            <span class="label">{{ t('auth.interests') }}</span>
            <div class="max-h-72 overflow-y-auto rounded-xl border border-line bg-white p-4"><TagPicker v-model="form.interests" /></div>
          </div>
          <label class="flex cursor-pointer gap-3 text-sm">
            <input v-model="form.agree" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" @change="delete errors.agree" />
            <span class="[&_a]:text-forest-600 [&_a]:underline" v-html="t('auth.agree', { terms: localePath('/terms'), privacy: localePath('/privacy') })" />
          </label>
          <p v-if="errors.agree" class="field-error -mt-4">{{ errors.agree }}</p>
        </div>
      </Transition>
      <div class="mt-8 flex gap-3">
        <button v-if="step > 0" type="button" class="btn btn-outline" @click="step--"><ArrowLeftIcon class="size-4" /> {{ t('auth.prev') }}</button>
        <button type="submit" class="btn btn-primary flex-1 py-3" :disabled="loading">{{ loading ? t('common.pleaseWait') : step < 2 ? t('auth.next') : t('auth.finish') }}</button>
      </div>
    </form>

    <p class="mt-8 text-center text-sm text-ink-soft">
      {{ t('auth.haveAccount') }}
      <NuxtLinkLocale :to="{ path: '/login', query: route.query }" class="font-medium text-forest-600 hover:underline">{{ t('auth.signIn') }}</NuxtLinkLocale>
    </p>
  </AuthShell>
</template>

<style scoped>
.step-enter-active,
.step-leave-active {
  transition: all 0.25s ease;
}
.step-enter-from {
  opacity: 0;
  transform: translateX(16px);
}
.step-leave-to {
  opacity: 0;
  transform: translateX(-16px);
}
</style>
