<script setup lang="ts">
import { EllipsisHorizontalIcon, FlagIcon, NoSymbolIcon } from '@heroicons/vue/24/outline'
import type { ReportReason, ReportTargetType } from '~/api'

/**
 * "…" menu for content you don't own: report the content, block the author.
 * (Required for user-generated content on the App Store / Google Play.)
 */
const props = defineProps<{ targetType: ReportTargetType; targetId: number; author?: { id: number; username: string } }>()

const auth = useAuthStore()
const ui = useUiStore()
const { reportApi, userApi } = useApi()
const { t } = useI18n()
const requireAuth = useRequireAuth()

const open = ref(false)
const el = ref<HTMLElement | null>(null)
useClickOutside(el, () => (open.value = false))

const dialog = ref(false)
const reason = ref<ReportReason | null>(null)
const note = ref('')
const sending = ref(false)
const REASONS: ReportReason[] = ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'WILDLIFE_HARM', 'SENSITIVE_LOCATION', 'COPYRIGHT', 'OTHER']

const startReport = () => {
  open.value = false
  if (!requireAuth(t('report.signIn'))) return
  reason.value = null
  note.value = ''
  dialog.value = true
}

const submit = async () => {
  if (!reason.value) return
  sending.value = true
  try {
    await reportApi.create({ targetType: props.targetType, targetId: props.targetId, reason: reason.value, note: note.value.trim() || undefined })
    dialog.value = false
    ui.toast(t('report.submitted'))
  } catch (err) {
    ui.toastError(err)
  } finally {
    sending.value = false
  }
}

const block = async () => {
  open.value = false
  if (!props.author || !requireAuth(t('report.signIn'))) return
  const ok = await ui.confirm({
    title: t('block.confirmTitle', { name: props.author.username }),
    message: t('block.confirmMessage'),
    confirmText: t('block.block'),
    danger: true
  })
  if (!ok) return
  try {
    await userApi.block(props.author.id)
    ui.toast(t('block.blocked', { name: props.author.username }))
    await navigateTo(useLocalePath()('/'))
  } catch (err) {
    ui.toastError(err)
  }
}
</script>

<template>
  <div v-if="auth.user?.id !== author?.id" ref="el" class="relative">
    <button type="button" class="rounded-full p-2 text-muted hover:bg-paper-2 hover:text-ink" :aria-label="t('common.more')" :aria-expanded="open" @click="open = !open">
      <EllipsisHorizontalIcon class="size-5" />
    </button>
    <div v-if="open" class="card absolute right-0 z-20 mt-1 w-52 p-1.5 text-sm">
      <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-paper" @click="startReport">
        <FlagIcon class="size-4 text-muted" /> {{ t('report.action') }}
      </button>
      <button v-if="author" type="button" class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-rust-600 hover:bg-rust-100/50" @click="block">
        <NoSymbolIcon class="size-4" /> {{ t('block.block') }}
      </button>
    </div>

    <Teleport to="body">
      <div v-if="dialog" class="fixed inset-0 z-[70] grid place-items-center bg-forest-950/50 p-4 backdrop-blur-sm" @click.self="dialog = false">
        <form class="card w-full max-w-md p-6" role="dialog" aria-modal="true" :aria-label="t('report.title')" @submit.prevent="submit">
          <h2 class="text-lg font-bold">{{ t('report.title') }}</h2>
          <p class="mt-1.5 text-sm text-ink-soft">{{ t('report.desc') }}</p>
          <fieldset class="mt-5 space-y-2">
            <label v-for="r in REASONS" :key="r" class="flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-sm transition" :class="reason === r ? 'border-forest-600 bg-forest-100/50' : 'border-line hover:border-forest-300'">
              <input v-model="reason" type="radio" name="reason" :value="r" class="accent-forest-700" />
              {{ t(`report.reasons.${r}`) }}
            </label>
          </fieldset>
          <label class="mt-4 block">
            <span class="label">{{ t('report.note') }}</span>
            <textarea v-model="note" rows="2" maxlength="500" class="input" />
          </label>
          <div class="mt-6 flex justify-end gap-2">
            <button type="button" class="btn btn-ghost" @click="dialog = false">{{ t('common.cancel') }}</button>
            <button type="submit" class="btn btn-danger" :disabled="!reason || sending">{{ t('report.submit') }}</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>
