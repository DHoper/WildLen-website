<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import StateBlock from '~/components/ui/StateBlock.vue'
import OutingEditor from '~/components/outing/OutingEditor.vue'
import { fromDetail, publishIssues, toInput, type EditorOuting, type EditorPhoto } from '~/components/outing/editor'

/** Resume a draft from the batch upload (and publish it), or edit a published journal's own fields. */
definePageMeta({ middleware: 'auth' })
const id = useRouteId()
const { t } = useI18n()
const localePath = useLocalePath()
const ui = useUiStore()
const auth = useAuthStore()
const qc = useQueryClient()
const { outingApi } = useApi()

const outing = ref<EditorOuting | null>(null)
const photos = ref<Record<string, EditorPhoto>>({})
const status = ref<'DRAFT' | 'PUBLISHED'>('DRAFT')
const loadError = ref(false)
const forbidden = ref(false)
const state = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const ethics = ref(false)
const busy = ref(false)

onMounted(async () => {
  try {
    const d = await outingApi.get(id.value)
    if (!auth.canEdit(d.author.id)) {
      forbidden.value = true
      return
    }
    const r = fromDetail(d)
    photos.value = r.photos
    outing.value = r.outing
    status.value = d.status
  } catch {
    loadError.value = true
  }
})

const save = async () => {
  if (!outing.value) return
  state.value = 'saving'
  try {
    await outingApi.update(id.value, toInput(outing.value, photos.value, status.value === 'DRAFT'))
    state.value = 'saved'
  } catch (err) {
    state.value = 'error'
    throw err
  }
}
// Drafts autosave; published journals save on demand.
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => (outing.value ? JSON.stringify(toInput(outing.value, photos.value, true)) : ''),
  (now, before) => {
    if (!before || status.value !== 'DRAFT') return
    clearTimeout(timer)
    timer = setTimeout(() => save().catch(() => {}), 2000)
  }
)
onBeforeUnmount(() => clearTimeout(timer))

const issues = computed(() => (outing.value ? publishIssues(outing.value, photos.value) : []))
const publish = async () => {
  if (!outing.value || issues.value.length || !ethics.value) return
  busy.value = true
  clearTimeout(timer)
  try {
    await save()
    await outingApi.publish(id.value)
    await qc.invalidateQueries({ queryKey: ['photos'] })
    qc.invalidateQueries({ queryKey: ['outings'] })
    ui.toast(t('outingNew.published', { n: 1 }, 1))
    navigateTo(localePath(`/outings/${id.value}`))
  } catch (err) {
    ui.toastError(err)
  } finally {
    busy.value = false
  }
}
const saveAndView = async () => {
  busy.value = true
  try {
    await save()
    qc.invalidateQueries({ queryKey: ['outing', id.value] })
    ui.toast(t('outingEdit.saved'))
    navigateTo(localePath(`/outings/${id.value}`))
  } catch (err) {
    ui.toastError(err)
  } finally {
    busy.value = false
  }
}
const discard = (key: string) => {
  photos.value = Object.fromEntries(Object.entries(photos.value).filter(([k]) => k !== key))
}
useHead({ title: () => t('outingEdit.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="container-page max-w-6xl py-10">
    <StateBlock v-if="forbidden" kind="error" :title="t('outingEdit.noPermission')" />
    <StateBlock v-else-if="loadError" kind="error" :title="t('outingEdit.loadFailed')" />
    <div v-else-if="!outing" class="h-96 animate-pulse rounded-2xl bg-paper-2" />
    <template v-else>
      <p class="eyebrow">{{ status === 'DRAFT' ? t('outingEdit.draftEyebrow') : t('outingEdit.eyebrow') }}</p>
      <h1 class="mt-2 mb-6 text-3xl font-black">{{ status === 'DRAFT' ? t('outingEdit.draftTitle') : t('outingEdit.title') }}</h1>
      <p v-if="status === 'PUBLISHED'" class="mb-6 max-w-2xl text-sm text-ink-soft">{{ t('outingEdit.publishedHint') }}</p>

      <OutingEditor v-model="outing" :photos="photos" :mode="status === 'DRAFT' ? 'draft' : 'published'" @discard="discard" />

      <ul v-if="status === 'DRAFT' && issues.length" class="mt-3 space-y-1 rounded-lg bg-ochre-100/60 px-4 py-2 text-xs text-ochre-800">
        <li v-for="(iss, j) in issues" :key="j" class="flex items-center gap-1.5"><ExclamationTriangleIcon class="size-3.5 shrink-0" />{{ t(iss.key, iss.params ?? {}) }}</li>
      </ul>

      <div class="sticky bottom-0 -mx-4 mt-8 flex flex-wrap items-center justify-end gap-4 border-t border-line bg-paper/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
        <span class="mr-auto text-xs text-muted">
          <template v-if="state === 'saving'">{{ t('outingNew.saving') }}</template>
          <template v-else-if="state === 'saved'"><CheckCircleIcon class="inline size-4 text-forest-600" /> {{ t('outingNew.saved') }}</template>
          <template v-else-if="state === 'error'">{{ t('outingNew.saveFailed') }}</template>
        </span>
        <template v-if="status === 'DRAFT'">
          <label class="flex max-w-md cursor-pointer gap-2.5 text-sm">
            <input v-model="ethics" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" />
            <span class="[&_a]:text-forest-600 [&_a]:underline" v-html="t('photoForm.ethics', { href: localePath('/guidelines') })" />
          </label>
          <button type="button" class="btn btn-primary min-w-32" :disabled="busy || !ethics || issues.length > 0" @click="publish">{{ busy ? t('common.saving') : t('outingEdit.publish') }}</button>
        </template>
        <template v-else>
          <NuxtLinkLocale :to="`/outings/${id}`" class="btn btn-ghost">{{ t('common.cancel') }}</NuxtLinkLocale>
          <button type="button" class="btn btn-primary min-w-28" :disabled="busy" @click="saveAndView">{{ busy ? t('common.saving') : t('common.saveChanges') }}</button>
        </template>
      </div>
    </template>
  </div>
</template>
