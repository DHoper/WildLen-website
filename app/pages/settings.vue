<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { CheckIcon, ArrowDownTrayIcon, CheckBadgeIcon, ExclamationCircleIcon, PhotoIcon } from '@heroicons/vue/24/outline'
import { AREA_KEYS, type HomeArea, type Locale, type SpeciesGroup } from '~/api'
import { GROUPS } from '~/utils/species'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import TagPicker from '~/components/form/TagPicker.vue'
import { AVATAR_COUNT } from '~/utils/format'
import GoogleSignIn from '~/components/auth/GoogleSignIn.vue'

definePageMeta({ middleware: 'auth' })

const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const { t, setLocale, locales } = useI18n()
const localePath = useLocalePath()
const { userApi, authApi, imageApi } = useApi()
const route = useRoute()
const user = auth.user!
const welcome = computed(() => route.query.welcome === '1')

// Sign-in methods come from /auth/me (not included in the login response).
const account = useQuery({ queryKey: ['account'], queryFn: authApi.me, enabled: import.meta.client })
const hasPassword = computed(() => account.data.value?.hasPassword !== false)
const googleEnabled = !!useRuntimeConfig().public.googleClientId
const linkGoogle = async (credential: string) => {
  try {
    await authApi.linkGoogle(credential)
    await account.refetch()
    ui.toast(t('settings.google.linked'))
  } catch (err) {
    ui.toastError(err)
  }
}
const unlinkGoogle = async () => {
  const ok = await ui.confirm({ title: t('settings.google.unlinkTitle'), message: t('settings.google.unlinkMessage'), confirmText: t('settings.google.unlink') })
  if (!ok) return
  try {
    await authApi.unlinkGoogle()
    await account.refetch()
    ui.toast(t('settings.google.unlinked'))
  } catch (err) {
    ui.toastError(err)
  }
}

// ── Profile ──
const profile = useForm(
  {
    username: user.username,
    bio: user.bio ?? '',
    avatarIndex: user.avatarIndex,
    avatarUrl: (user.avatarUrl ?? null) as string | null,
    homeArea: (user.homeArea ?? '') as HomeArea | '',
    specialties: [...(user.specialties ?? [])] as SpeciesGroup[],
    interests: [...user.interests],
    locale: (user.locale ?? 'zh-TW') as Locale
  },
  {
    username: (v) => (len(v) < 2 || len(v) > 20 ? t('settings.errors.username') : undefined),
    bio: (v) => (len(v) > 300 ? t('settings.errors.bio') : undefined)
  }
)
const saveProfile = () =>
  profile.submit(async (v) => {
    const localeChanged = v.locale !== user.locale
    await auth.updateProfile({
      username: v.username.trim(),
      bio: v.bio.trim() || null,
      avatarIndex: v.avatarIndex,
      avatarUrl: v.avatarUrl,
      homeArea: v.homeArea || null,
      specialties: v.specialties,
      interests: v.interests,
      locale: v.locale
    })
    qc.invalidateQueries({ queryKey: ['user', user.id] })
    if (localeChanged) await setLocale(v.locale)
    ui.toast(t('settings.saved'))
  })

// Avatar photo: uploaded as the member's own image, saved with the profile.
const MAX_AVATAR_MB = 10
const uploading = ref(false)
const avatarInput = ref<HTMLInputElement | null>(null)
const uploadAvatar = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) return ui.toast(t('settings.avatarPhoto.type'), 'error')
  if (file.size > MAX_AVATAR_MB * 1024 * 1024) return ui.toast(t('settings.avatarPhoto.size', { mb: MAX_AVATAR_MB }), 'error')
  uploading.value = true
  try {
    const [img] = await imageApi.upload([file], 'avatars')
    if (img) profile.values.avatarUrl = img.url
  } catch (err) {
    ui.toastError(err)
  } finally {
    uploading.value = false
  }
}
const pickTone = (i: number) => {
  profile.values.avatarIndex = i
  profile.values.avatarUrl = null
}
const MAX_SPECIALTIES = 4
const toggleSpecialty = (g: SpeciesGroup) => {
  const list = profile.values.specialties
  if (list.includes(g)) profile.values.specialties = list.filter((x) => x !== g)
  else if (list.length < MAX_SPECIALTIES) profile.values.specialties = [...list, g]
}

// ── Password ──
const pw = reactive({ current: '', next: '', confirm: '' })
const pwError = ref('')
const pwSaving = ref(false)
const pwStrong = computed(() => pw.next.length >= 8 && /[A-Za-z]/.test(pw.next) && /\d/.test(pw.next))
const changePassword = async () => {
  pwError.value = ''
  if (hasPassword.value && !pw.current) return (pwError.value = t('settings.errors.current'))
  if (!pwStrong.value) return (pwError.value = t('settings.errors.weak'))
  if (pw.next !== pw.confirm) return (pwError.value = t('settings.errors.mismatch'))
  pwSaving.value = true
  try {
    await userApi.changePassword(pw.current, pw.next)
    Object.assign(pw, { current: '', next: '', confirm: '' })
    ui.toast(hasPassword.value ? t('settings.passwordUpdated') : t('settings.passwordSet'))
    account.refetch()
  } catch (err) {
    ui.toastError(err)
  } finally {
    pwSaving.value = false
  }
}

// ── Blocked users ──
const blocks = useQuery({ queryKey: ['blocks'], queryFn: userApi.blocks })
const unblock = async (id: number) => {
  try {
    await userApi.unblock(id)
    qc.invalidateQueries({ queryKey: ['blocks'] })
    ui.toast(t('block.unblocked'))
  } catch (err) {
    ui.toastError(err)
  }
}

// ── Data export / deletion ──
const exporting = ref(false)
const exportData = async () => {
  exporting.value = true
  try {
    const data = await userApi.exportMe()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `wildlens-${user.id}-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (err) {
    ui.toastError(err)
  } finally {
    exporting.value = false
  }
}

const deleteAccount = async () => {
  const value = await ui.confirmWithPassword({
    title: t('settings.deleteConfirmTitle'),
    message: t('settings.deleteHint'),
    confirmText: t('settings.deleteAccount'),
    danger: true,
    passwordLabel: hasPassword.value ? t('settings.deletePassword') : t('settings.deleteEmail', { email: user.email }),
    plainInput: !hasPassword.value
  })
  if (!value) return
  try {
    await userApi.deleteMe(hasPassword.value ? { password: value } : { confirmEmail: value })
    auth.clearSession()
    ui.toast(t('settings.deleted'), 'info')
    await navigateTo(localePath('/'), { replace: true })
  } catch (err) {
    ui.toastError(err)
  }
}

useHead({ title: () => t('settings.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="container-page max-w-3xl py-10">
    <p class="eyebrow">{{ t('settings.eyebrow') }}</p>
    <h1 class="mt-2 text-3xl font-black">{{ t('settings.title') }}</h1>
    <div v-if="welcome" class="mt-6 rounded-xl border border-forest-500/30 bg-forest-100/50 px-5 py-4 text-sm text-forest-800">
      <p class="font-semibold">{{ t('settings.welcomeTitle', { name: user.username }) }}</p>
      <p class="mt-1">{{ t('settings.welcomeBody') }}</p>
    </div>

    <form class="card mt-8 space-y-7 p-6 sm:p-8" novalidate @submit.prevent="saveProfile">
      <h2 class="text-xl font-bold">{{ t('settings.profile') }}</h2>
      <div>
        <span class="label">{{ t('settings.avatar') }}</span>
        <div class="mb-4 flex flex-wrap items-center gap-4">
          <UserAvatar :index="profile.values.avatarIndex" :src="profile.values.avatarUrl" :name="profile.values.username || user.username" :size="72" />
          <div class="flex flex-wrap gap-2">
            <input ref="avatarInput" type="file" accept="image/*" class="sr-only" :aria-label="t('settings.avatarPhoto.upload')" @change="uploadAvatar" />
            <button type="button" class="btn btn-outline btn-sm" :disabled="uploading" @click="avatarInput?.click()">
              <PhotoIcon class="size-4" /> {{ uploading ? t('settings.avatarPhoto.uploading') : profile.values.avatarUrl ? t('settings.avatarPhoto.replace') : t('settings.avatarPhoto.upload') }}
            </button>
            <button v-if="profile.values.avatarUrl" type="button" class="btn btn-outline btn-sm" @click="profile.values.avatarUrl = null">{{ t('settings.avatarPhoto.remove') }}</button>
          </div>
        </div>
        <p class="mb-2 text-xs text-muted">{{ t('settings.avatarPhoto.orTone') }}</p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="i in AVATAR_COUNT"
            :key="i"
            type="button"
            class="rounded-full p-0.5 ring-2 transition"
            :class="!profile.values.avatarUrl && profile.values.avatarIndex === i ? 'ring-ochre-500' : 'ring-transparent hover:ring-line'"
            :aria-label="t('auth.avatarN', { n: i })"
            :aria-pressed="!profile.values.avatarUrl && profile.values.avatarIndex === i"
            @click="pickTone(i)"
          >
            <UserAvatar :index="i" :name="profile.values.username || user.username" :size="40" class="ring-0!" />
          </button>
        </div>
      </div>
      <div class="grid gap-5 sm:grid-cols-2">
        <div>
          <label class="label" for="username">{{ t('settings.username') }}</label>
          <input id="username" v-model="profile.values.username" class="input" :class="{ 'input-error': profile.errors.username }" maxlength="20" />
          <p v-if="profile.errors.username" class="field-error">{{ profile.errors.username }}</p>
        </div>
        <div>
          <span class="label flex items-center gap-2">
            {{ t('settings.email') }}
            <span v-if="user.emailVerified !== false" class="inline-flex items-center gap-0.5 text-xs text-forest-600"><CheckBadgeIcon class="size-4" />{{ t('settings.verified') }}</span>
            <span v-else class="inline-flex items-center gap-0.5 text-xs text-ochre-700"><ExclamationCircleIcon class="size-4" />{{ t('settings.unverified') }}</span>
          </span>
          <input :value="user.email" class="input bg-paper-2! text-muted" disabled />
        </div>
      </div>
      <div>
        <div class="flex justify-between">
          <label class="label" for="bio">{{ t('settings.bio') }}</label>
          <span class="text-xs text-muted">{{ t('common.remaining', { n: len(profile.values.bio), max: 300 }) }}</span>
        </div>
        <textarea id="bio" v-model="profile.values.bio" rows="3" class="input" maxlength="300" :placeholder="t('settings.bioPlaceholder')" />
        <p v-if="profile.errors.bio" class="field-error">{{ profile.errors.bio }}</p>
      </div>
      <div>
        <label class="label" for="locale">{{ t('settings.language') }}</label>
        <select id="locale" v-model="profile.values.locale" class="input sm:w-64">
          <option v-for="l in locales" :key="l.code" :value="l.code">{{ l.name }}</option>
        </select>
      </div>
      <div class="grid gap-5 sm:grid-cols-2">
        <div>
          <label class="label" for="homeArea">{{ t('settings.homeArea') }}</label>
          <select id="homeArea" v-model="profile.values.homeArea" class="input">
            <option value="">{{ t('settings.homeAreaNone') }}</option>
            <option v-for="a in AREA_KEYS" :key="a" :value="a">{{ t(`area.${a}`) }}</option>
            <option value="other">{{ t('area.other') }}</option>
          </select>
          <p class="mt-1.5 text-xs text-muted">{{ t('settings.homeAreaHint') }}</p>
        </div>
      </div>
      <div>
        <span class="label">{{ t('settings.specialties') }}</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="g in GROUPS"
            :key="g.value"
            type="button"
            class="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm transition disabled:opacity-40"
            :class="profile.values.specialties.includes(g.value) ? 'bg-forest-700 text-white shadow-sm' : 'bg-white text-ink-soft ring-1 ring-line hover:ring-forest-300'"
            :disabled="!profile.values.specialties.includes(g.value) && profile.values.specialties.length >= MAX_SPECIALTIES"
            :aria-pressed="profile.values.specialties.includes(g.value)"
            @click="toggleSpecialty(g.value)"
          >
            <CheckIcon v-if="profile.values.specialties.includes(g.value)" class="size-4" />
            {{ t(`species.groups.${g.value}`) }}
          </button>
        </div>
        <p class="mt-1.5 text-xs text-muted">{{ t('common.remaining', { n: profile.values.specialties.length, max: MAX_SPECIALTIES }) }}</p>
      </div>
      <div>
        <span class="label">{{ t('settings.interests') }}</span>
        <TagPicker v-model="profile.values.interests" />
      </div>
      <div class="flex justify-end border-t border-line pt-6">
        <button type="submit" class="btn btn-primary" :disabled="profile.submitting.value"><CheckIcon class="size-4" /> {{ profile.submitting.value ? t('common.saving') : t('common.saveChanges') }}</button>
      </div>
    </form>

    <section v-if="googleEnabled || account.data.value?.googleLinked" class="card mt-8 p-6 sm:p-8">
      <h2 class="text-xl font-bold">{{ t('settings.google.title') }}</h2>
      <div class="mt-5 flex flex-wrap items-center gap-4">
        <svg class="size-6 shrink-0" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
        <div class="min-w-0 flex-1">
          <p class="font-medium">Google</p>
          <p class="text-sm text-muted">{{ account.data.value?.googleLinked ? t('settings.google.linkedAs', { email: user.email }) : t('settings.google.notLinked') }}</p>
        </div>
        <button v-if="account.data.value?.googleLinked" type="button" class="btn btn-outline btn-sm" :disabled="!hasPassword" :title="hasPassword ? undefined : t('settings.google.needPassword')" @click="unlinkGoogle">{{ t('settings.google.unlink') }}</button>
        <div v-else-if="account.data.value" class="w-60"><GoogleSignIn text="continue_with" @credential="linkGoogle" /></div>
      </div>
      <p v-if="account.data.value?.googleLinked && !hasPassword" class="mt-3 text-xs text-muted">{{ t('settings.google.needPassword') }}</p>
    </section>

    <form class="card mt-8 space-y-5 p-6 sm:p-8" novalidate @submit.prevent="changePassword">
      <h2 class="text-xl font-bold">{{ hasPassword ? t('settings.password') : t('settings.setPassword') }}</h2>
      <p v-if="!hasPassword" class="text-sm text-ink-soft">{{ t('settings.setPasswordHint') }}</p>
      <div v-if="hasPassword">
        <label class="label" for="pw-current">{{ t('settings.currentPassword') }}</label>
        <input id="pw-current" v-model="pw.current" type="password" class="input" autocomplete="current-password" />
      </div>
      <div class="grid gap-5 sm:grid-cols-2">
        <div>
          <label class="label" for="pw-next">{{ t('settings.newPassword') }}</label>
          <input id="pw-next" v-model="pw.next" type="password" class="input" autocomplete="new-password" />
        </div>
        <div>
          <label class="label" for="pw-confirm">{{ t('settings.confirmPassword') }}</label>
          <input id="pw-confirm" v-model="pw.confirm" type="password" class="input" autocomplete="new-password" />
        </div>
      </div>
      <p class="text-xs text-muted">{{ t('settings.passwordRule') }}</p>
      <p v-if="pwError" role="alert" class="rounded-xl bg-rust-100 px-4 py-3 text-sm text-rust-600">{{ pwError }}</p>
      <div class="flex justify-end">
        <button type="submit" class="btn btn-outline" :disabled="pwSaving">{{ pwSaving ? t('settings.updatingPassword') : hasPassword ? t('settings.updatePassword') : t('settings.setPassword') }}</button>
      </div>
    </form>

    <section class="card mt-8 p-6 sm:p-8">
      <h2 class="text-xl font-bold">{{ t('settings.blocked') }}</h2>
      <ul v-if="blocks.data.value?.length" class="mt-4 divide-y divide-line">
        <li v-for="b in blocks.data.value" :key="b.id" class="flex items-center gap-3 py-3">
          <UserAvatar :index="b.avatarIndex" :src="b.avatarUrl" :name="b.username" :size="32" />
          <span class="flex-1 text-sm font-medium">{{ b.username }}</span>
          <button type="button" class="btn btn-ghost btn-sm" @click="unblock(b.id)">{{ t('block.unblock') }}</button>
        </li>
      </ul>
      <p v-else class="mt-3 text-sm text-muted">{{ t('settings.noBlocked') }}</p>
    </section>

    <section class="card mt-8 p-6 sm:p-8">
      <h2 class="text-xl font-bold">{{ t('settings.data') }}</h2>
      <p class="mt-2 text-sm text-ink-soft">{{ t('settings.exportHint') }}</p>
      <button type="button" class="btn btn-outline mt-4" :disabled="exporting" @click="exportData"><ArrowDownTrayIcon class="size-4" /> {{ exporting ? t('settings.exporting') : t('settings.export') }}</button>
    </section>

    <section class="mt-8 rounded-[var(--radius-card)] border border-rust-500/40 bg-rust-100/30 p-6 sm:p-8">
      <h2 class="text-xl font-bold text-rust-600">{{ t('settings.dangerZone') }}</h2>
      <p class="mt-2 text-sm text-ink-soft">{{ t('settings.deleteHint') }}</p>
      <button type="button" class="btn btn-danger mt-4" @click="deleteAccount">{{ t('settings.deleteAccount') }}</button>
    </section>
  </div>
</template>
