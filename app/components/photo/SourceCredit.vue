<script setup lang="ts">
import { computed } from 'vue'
import { ArrowTopRightOnSquareIcon } from '@heroicons/vue/24/outline'
import type { Author, PhotoLicense } from '~/api'

/**
 * Who made the photo and under what licence. Imported records credit the original
 * observer and link to the source; WildLens uploads show the member and their licence.
 * `variant`: 'line' (under a photo), 'dark' (lightbox), 'card' (overlay on a card).
 */
const props = withDefaults(
  defineProps<{
    photo: { author: Author; license?: PhotoLicense; sourceName?: string | null; sourceAuthor?: string | null; sourceUrl?: string | null }
    variant?: 'line' | 'dark' | 'card'
  }>(),
  { variant: 'line' }
)
const { t } = useI18n()
const { licenseLabel } = useFormat()
const imported = computed(() => !!props.photo.sourceName)
const who = computed(() => (imported.value ? props.photo.sourceAuthor : props.photo.author.username))
const license = computed(() => licenseLabel(props.photo.license ?? 'ALL_RIGHTS_RESERVED'))
const LICENSE_URL: Partial<Record<PhotoLicense, string>> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  CC_BY: 'https://creativecommons.org/licenses/by/4.0/',
  CC_BY_NC: 'https://creativecommons.org/licenses/by-nc/4.0/'
}
const licenseUrl = computed(() => LICENSE_URL[props.photo.license ?? 'ALL_RIGHTS_RESERVED'])
</script>

<template>
  <span v-if="variant === 'card'" class="truncate">{{ photo.license === 'CC0' ? '' : '© ' }}{{ who }}<template v-if="imported"> · {{ license }}</template></span>
  <p v-else class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs" :class="variant === 'dark' ? 'text-white/60' : 'text-muted'">
    <span>{{ t('source.photoBy', { name: who }) }}</span>
    <span aria-hidden="true">·</span>
    <a v-if="licenseUrl" :href="licenseUrl" target="_blank" rel="noopener license" class="underline-offset-2 hover:underline">{{ license }}</a>
    <span v-else>{{ license }}</span>
    <template v-if="imported && photo.sourceUrl">
      <span aria-hidden="true">·</span>
      <a :href="photo.sourceUrl" target="_blank" rel="noopener" class="inline-flex items-center gap-0.5 font-medium underline-offset-2 hover:underline" :class="variant === 'dark' ? 'text-white/80' : 'text-forest-600'">
        {{ t('source.viewOriginal', { source: photo.sourceName }) }}<ArrowTopRightOnSquareIcon class="size-3" />
      </a>
    </template>
  </p>
</template>
