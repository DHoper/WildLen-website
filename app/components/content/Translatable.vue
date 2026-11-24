<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { LanguageIcon } from '@heroicons/vue/24/outline'

/**
 * Wraps user content that may be in another language. The default slot receives
 * `out` (translated texts when toggled on, otherwise the originals); a small
 * "Translate" toggle is shown only when the content's language differs from the UI
 * and the server has translation configured.
 */
const props = defineProps<{ texts: string[]; compact?: boolean }>()
const { t } = useI18n()
const ui = useUiStore()
const { enabled, isForeign, translate, locale } = useContentTranslation()

const translated = ref<string[] | null>(null)
const showing = ref(false)
const loading = ref(false)
const foreign = computed(() => enabled.value && isForeign(props.texts))
const out = computed(() => (showing.value && translated.value ? translated.value : props.texts))

// New content or a new UI language invalidates the translation.
watch([() => props.texts.join('\u0000'), locale], () => {
  translated.value = null
  showing.value = false
})

const toggle = async () => {
  if (showing.value) return void (showing.value = false)
  if (!translated.value) {
    loading.value = true
    try {
      translated.value = await translate(props.texts)
    } catch (err) {
      ui.toastError(err)
      return
    } finally {
      loading.value = false
    }
  }
  showing.value = true
}
</script>

<template>
  <div>
    <slot :out="out" :translated="showing" />
    <button
      v-if="foreign"
      type="button"
      class="inline-flex items-center gap-1 text-xs font-medium text-forest-600 hover:underline disabled:opacity-60"
      :class="compact ? 'mt-1' : 'mt-3'"
      :disabled="loading"
      @click="toggle"
    >
      <LanguageIcon class="size-3.5" />
      {{ loading ? t('translate.loading') : showing ? t('translate.showOriginal') : t('translate.translate') }}
    </button>
    <span v-if="showing" class="ml-2 text-[11px] text-muted">{{ t('translate.machine') }}</span>
  </div>
</template>
