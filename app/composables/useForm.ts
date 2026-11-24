import { reactive, ref } from 'vue'
import { ApiError } from '~/api'
import { useUiStore } from '@/stores/ui'

type Rules<T> = Partial<Record<keyof T, (value: T[keyof T], all: T) => string | undefined>>

/**
 * Tiny form helper: client-side rules that mirror the API's validation, plus mapping
 * of server-side 422 field errors back onto the same `errors` object.
 */
export const useForm = <T extends Record<string, unknown>>(initial: T, rules: Rules<T>) => {
  const values = reactive({ ...initial }) as T
  const errors = reactive<Partial<Record<keyof T & string, string>>>({}) as Partial<Record<keyof T, string>>
  const submitted = ref(false)
  const submitting = ref(false)
  const ui = useUiStore()
  const { t } = useNuxtApp().$i18n as { t: (k: string) => string }

  const validateField = (key: keyof T) => {
    const msg = rules[key]?.(values[key], values)
    if (msg) errors[key] = msg
    else Reflect.deleteProperty(errors, key)
    return !msg
  }

  const validate = () => (Object.keys(rules) as (keyof T)[]).map(validateField).every(Boolean)

  /** Runs `action` if valid; maps API validation errors onto fields. */
  const submit = async (action: (v: T) => Promise<void>) => {
    submitted.value = true
    if (!validate()) {
      ui.toast(t('errors.checkForm'), 'error')
      return
    }
    submitting.value = true
    try {
      await action(values)
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) {
        for (const [path, message] of Object.entries(err.fieldErrors)) {
          const key = path.split('.')[0] as keyof T
          if (key in values) errors[key] = message
        }
      }
      ui.toastError(err)
    } finally {
      submitting.value = false
    }
  }

  return { values, errors, submitted, submitting, validate, validateField, submit }
}

/** Character length counting CJK as one char each (matches the API). */
export const len = (s: unknown) => (typeof s === 'string' ? [...s.trim()].length : 0)
