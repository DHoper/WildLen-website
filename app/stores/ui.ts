import { defineStore } from 'pinia'
import { ref } from 'vue'
import { ApiError } from '~/api'

export interface Toast {
  id: number
  kind: 'success' | 'error' | 'info'
  message: string
}

export interface ConfirmRequest {
  title: string
  message?: string
  confirmText?: string
  danger?: boolean
  /** Optional password field (e.g. account deletion). */
  withPassword?: string
  /** Show the field as plain text (e.g. typing an e-mail to confirm). */
  plainInput?: boolean
  resolve: (ok: boolean | string) => void
}

/** Global toasts + confirm dialog. */
export const useUiStore = defineStore('ui', () => {
  const nuxtApp = useNuxtApp()
  const toasts = ref<Toast[]>([])
  const confirmRequest = ref<ConfirmRequest | null>(null)
  let seq = 0

  const dismiss = (id: number) => {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  const toast = (message: string, kind: Toast['kind'] = 'success') => {
    if (import.meta.server) return
    const id = ++seq
    toasts.value.push({ id, kind, message })
    setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3500)
  }

  /** Shows a friendly message for any thrown error (API messages are already localized). */
  const toastError = (err: unknown, fallback?: string) => {
    const t = (nuxtApp.$i18n as { t: (k: string) => string }).t
    toast(err instanceof ApiError ? err.message : (fallback ?? t('errors.generic')), 'error')
  }

  const confirm = (req: Omit<ConfirmRequest, 'resolve' | 'withPassword'>) =>
    new Promise<boolean>((resolve) => {
      confirmRequest.value = { ...req, resolve: (v) => resolve(v !== false) }
    })

  /** Confirm dialog with a password input; resolves to the password or null. */
  const confirmWithPassword = (req: Omit<ConfirmRequest, 'resolve' | 'withPassword'> & { passwordLabel: string; plainInput?: boolean }) =>
    new Promise<string | null>((resolve) => {
      confirmRequest.value = { ...req, withPassword: req.passwordLabel, resolve: (v) => resolve(typeof v === 'string' ? v : null) }
    })

  const settleConfirm = (value: boolean | string) => {
    confirmRequest.value?.resolve(value)
    confirmRequest.value = null
  }

  return { toasts, toast, toastError, dismiss, confirmRequest, confirm, confirmWithPassword, settleConfirm }
})
