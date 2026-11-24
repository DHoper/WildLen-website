<script setup lang="ts">
import { LanguageIcon } from '@heroicons/vue/24/outline'

/** Switches UI language; signed-in users also get emails in that language. */
defineProps<{ light?: boolean; block?: boolean }>()

const { locale, locales, setLocale, t } = useI18n()
const auth = useAuthStore()
const other = computed(() => locales.value.find((l) => l.code !== locale.value))

const toggle = async () => {
  const next = other.value
  if (!next) return
  await setLocale(next.code)
  if (auth.user) auth.updateProfile({ locale: next.code as 'zh-TW' | 'en' }).catch(() => undefined)
}
</script>

<template>
  <button
    v-if="other"
    type="button"
    class="inline-flex items-center gap-1.5 rounded-full text-sm font-medium transition"
    :class="[
      block ? 'w-full justify-center px-4 py-2.5 ring-1 ring-line hover:bg-paper-2' : 'px-3 py-2',
      !block && (light ? 'text-white/85 hover:bg-white/10 hover:text-white' : 'text-ink-soft hover:bg-paper-2 hover:text-ink')
    ]"
    :aria-label="`${t('nav.language')}: ${other.name}`"
    :lang="other.code"
    @click="toggle"
  >
    <LanguageIcon class="size-5" />
    <span :class="block ? '' : 'hidden lg:inline'">{{ other.code === 'en' ? 'EN' : '中文' }}</span>
  </button>
</template>
