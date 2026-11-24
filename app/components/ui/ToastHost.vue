<script setup lang="ts">
import { CheckCircleIcon, ExclamationTriangleIcon, InformationCircleIcon, XMarkIcon } from '@heroicons/vue/24/outline'

const ui = useUiStore()
const { t } = useI18n()
const icons = { success: CheckCircleIcon, error: ExclamationTriangleIcon, info: InformationCircleIcon }
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
    <TransitionGroup name="toast">
      <div
        v-for="toast in ui.toasts"
        :key="toast.id"
        role="status"
        class="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-[var(--shadow-lift)]"
        :class="toast.kind === 'error' ? 'bg-rust-500 text-white' : 'bg-forest-900 text-paper'"
      >
        <component :is="icons[toast.kind]" class="size-5 shrink-0" :class="toast.kind === 'success' ? 'text-ochre-300' : ''" />
        <span class="flex-1">{{ toast.message }}</span>
        <button type="button" class="rounded-full p-1 opacity-70 hover:opacity-100" :aria-label="t('common.close')" @click="ui.dismiss(toast.id)">
          <XMarkIcon class="size-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
