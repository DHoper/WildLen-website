<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { ExclamationTriangleIcon } from '@heroicons/vue/24/outline'

const ui = useUiStore()
const { t } = useI18n()
const cancelBtn = ref<HTMLButtonElement | null>(null)
const passwordInput = ref<HTMLInputElement | null>(null)
const password = ref('')

watch(
  () => ui.confirmRequest,
  async (req) => {
    password.value = ''
    if (req) {
      await nextTick()
      ;(req.withPassword ? passwordInput.value : cancelBtn.value)?.focus()
    }
  }
)

const confirm = () => {
  if (ui.confirmRequest?.withPassword) {
    if (password.value) ui.settleConfirm(password.value)
  } else ui.settleConfirm(true)
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="ui.confirmRequest"
        class="fixed inset-0 z-[70] grid place-items-center bg-forest-950/50 p-4 backdrop-blur-sm"
        @click.self="ui.settleConfirm(false)"
        @keydown.esc="ui.settleConfirm(false)"
      >
        <form role="alertdialog" aria-modal="true" :aria-label="ui.confirmRequest.title" class="card w-full max-w-sm p-6" @submit.prevent="confirm">
          <div class="flex gap-4">
            <div v-if="ui.confirmRequest.danger" class="grid size-10 shrink-0 place-items-center rounded-full bg-rust-100 text-rust-500">
              <ExclamationTriangleIcon class="size-5" />
            </div>
            <div class="min-w-0 flex-1">
              <h2 class="text-lg font-bold">{{ ui.confirmRequest.title }}</h2>
              <p v-if="ui.confirmRequest.message" class="mt-1.5 text-sm text-ink-soft">{{ ui.confirmRequest.message }}</p>
              <label v-if="ui.confirmRequest.withPassword" class="mt-4 block">
                <span class="label">{{ ui.confirmRequest.withPassword }}</span>
                <input ref="passwordInput" v-model="password" :type="ui.confirmRequest.plainInput ? 'email' : 'password'" class="input" :autocomplete="ui.confirmRequest.plainInput ? 'off' : 'current-password'" />
              </label>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-2">
            <button ref="cancelBtn" type="button" class="btn btn-ghost" @click="ui.settleConfirm(false)">{{ t('common.cancel') }}</button>
            <button
              type="submit"
              class="btn"
              :class="ui.confirmRequest.danger ? 'btn-danger' : 'btn-primary'"
              :disabled="!!ui.confirmRequest.withPassword && !password"
            >
              {{ ui.confirmRequest.confirmText ?? t('common.confirm') }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
</style>
