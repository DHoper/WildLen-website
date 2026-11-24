<script setup lang="ts">
/** Empty / error / not-found placeholder. */
withDefaults(
  defineProps<{ kind?: 'empty' | 'error'; title: string; message?: string }>(),
  { kind: 'empty', message: '' }
)
defineEmits<{ retry: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="flex flex-col items-center px-6 py-16 text-center">
    <div
      class="mb-5 grid size-16 place-items-center rounded-full"
      :class="kind === 'error' ? 'bg-rust-100' : 'bg-forest-100'"
    >
      <img
        src="/images/deer.png"
        alt=""
        class="w-8"
        :style="{ filter: kind === 'error' ? 'invert(35%) sepia(60%) saturate(700%) hue-rotate(330deg)' : 'invert(25%) sepia(20%) saturate(600%) hue-rotate(90deg)' }"
      />
    </div>
    <h3 class="text-lg font-bold">{{ title }}</h3>
    <p v-if="message" class="mt-1.5 max-w-sm text-sm text-muted">{{ message }}</p>
    <div class="mt-5 flex gap-2">
      <slot>
        <button v-if="kind === 'error'" type="button" class="btn btn-outline" @click="$emit('retry')">{{ t('common.retry') }}</button>
      </slot>
    </div>
  </div>
</template>
