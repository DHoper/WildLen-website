<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useQueryClient, useQuery } from '@tanstack/vue-query'
import { ChatBubbleLeftRightIcon, QuestionMarkCircleIcon } from '@heroicons/vue/24/outline'
import type { Delta, PostType } from '~/api'
import RichEditor from './RichEditor.vue'
import TagPicker from './TagPicker.vue'
import RichContent from '~/components/content/RichContent.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import { isDeltaEmpty } from '~/utils/delta'

/** Create (no `id`) or edit a discussion post. */
const props = defineProps<{ id?: number }>()
const isEdit = computed(() => props.id !== undefined)
const qc = useQueryClient()
const auth = useAuthStore()
const ui = useUiStore()
const { t } = useI18n()
const localePath = useLocalePath()
const { communityApi } = useApi()
const route = useRoute()
const categories = useQuery({ queryKey: ['forum', 'categories'], queryFn: communityApi.categories, staleTime: 5 * 60_000 })
// Admin-only boards (announcements) are hidden from regular members.
const boards = computed(() => (categories.data.value ?? []).filter((c) => !c.adminOnly || auth.isAdmin))

const loading = ref(isEdit.value)
const forbidden = ref(false)
const preview = ref(false)

const textLength = (d: Delta | null) => (d?.ops ?? []).map((o) => (typeof o.insert === 'string' ? o.insert : '')).join('').replace(/\s/g, '').length

const form = useForm(
  {
    title: '',
    content: null as Delta | null,
    tags: [] as string[],
    categoryKey: typeof route.query.category === 'string' ? route.query.category : '',
    type: (route.query.type === 'QUESTION' ? 'QUESTION' : 'DISCUSSION') as PostType
  },
  {
    categoryKey: (v) => (v ? undefined : t('forum.form.errors.board')),
    title: (v) => (len(v) < 2 ? t('postForm.errors.titleMin') : len(v) > 60 ? t('postForm.errors.titleMax') : undefined),
    content: (v) => (isDeltaEmpty(v as Delta) || textLength(v as Delta) < 5 ? t('postForm.errors.content') : undefined)
  }
)
const { values, errors } = form
const back = useBack('/community')
const dirty = ref(false)
watch(() => JSON.stringify(values), () => !loading.value && (dirty.value = true))
useLeaveGuard(dirty)
watch(() => ({ ...values }), () => form.submitted.value && form.validate(), { deep: true })

onMounted(async () => {
  if (!props.id) return
  try {
    const p = await communityApi.get(props.id)
    if (!auth.canEdit(p.author.id)) {
      forbidden.value = true
      return
    }
    Object.assign(values, { title: p.title, content: p.content, tags: p.tags, categoryKey: p.category?.key ?? '', type: p.type ?? 'DISCUSSION' })
    await nextTick()
  } catch (err) {
    ui.toastError(err)
    navigateTo(localePath('/community'), { replace: true })
  } finally {
    loading.value = false
  }
})

const save = () =>
  form.submit(async (v) => {
    const body = { title: v.title.trim(), content: v.content!, tags: v.tags, categoryKey: v.categoryKey, type: v.type }
    const { id } = props.id ? await communityApi.update(props.id, body) : await communityApi.create(body)
    dirty.value = false
    await qc.invalidateQueries({ queryKey: ['community'] })
    qc.removeQueries({ queryKey: ['post', id] })
    ui.toast(isEdit.value ? t('postForm.updated') : t('postForm.published'))
    navigateTo(localePath(`/community/posts/${id}`))
  })
</script>

<template>
  <div class="container-page max-w-3xl py-10">
    <StateBlock v-if="forbidden" kind="error" :title="t('postForm.noPermission')" />
    <template v-else>
      <div class="flex items-end justify-between gap-4">
        <div>
          <NuxtLinkLocale to="/community" class="eyebrow hover:underline">{{ t('forum.title') }}</NuxtLinkLocale>
          <h1 class="mt-2 text-3xl font-black">{{ isEdit ? t('postForm.titleEdit') : t('postForm.titleNew') }}</h1>
        </div>
        <div class="flex gap-1 rounded-full bg-paper-2 p-1">
          <button type="button" class="tab" :class="{ 'tab-active': !preview }" @click="preview = false">{{ t('postForm.edit') }}</button>
          <button type="button" class="tab" :class="{ 'tab-active': preview }" @click="preview = true">{{ t('postForm.preview') }}</button>
        </div>
      </div>

      <div v-if="loading" class="mt-10 h-96 animate-pulse rounded-2xl bg-paper-2" />
      <form v-else class="mt-8 space-y-8" novalidate @submit.prevent="save">
        <div v-show="!preview" class="space-y-8">
          <div class="grid gap-5 sm:grid-cols-[1fr_auto]">
            <div>
              <label class="label" for="board">{{ t('forum.form.board') }}</label>
              <select id="board" v-model="values.categoryKey" class="input" :class="{ 'input-error': errors.categoryKey }">
                <option value="" disabled>{{ t('forum.form.boardPlaceholder') }}</option>
                <option v-for="c in boards" :key="c.key" :value="c.key">{{ c.name }}</option>
              </select>
              <p v-if="errors.categoryKey" class="field-error">{{ errors.categoryKey }}</p>
            </div>
            <fieldset>
              <legend class="label">{{ t('forum.form.type') }}</legend>
              <div class="flex gap-2">
                <label
                  v-for="opt in (['DISCUSSION', 'QUESTION'] as const)"
                  :key="opt"
                  class="flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3.5 py-2 text-sm transition"
                  :class="values.type === opt ? 'border-forest-600 bg-forest-100/50' : 'border-line hover:border-forest-300'"
                  :title="t(`forum.typeHint.${opt}`)"
                >
                  <input v-model="values.type" type="radio" name="type" :value="opt" class="sr-only" />
                  <component :is="opt === 'QUESTION' ? QuestionMarkCircleIcon : ChatBubbleLeftRightIcon" class="size-4" />
                  {{ t(`forum.type.${opt}`) }}
                </label>
              </div>
            </fieldset>
          </div>
          <p class="-mt-5 text-xs text-muted">{{ t(`forum.typeHint.${values.type}`) }}</p>
          <div>
            <label class="label" for="title">{{ t('postForm.titleLabel') }}</label>
            <input id="title" v-model="values.title" class="input text-lg" :class="{ 'input-error': errors.title }" maxlength="60" :placeholder="t('postForm.titlePlaceholder')" />
            <p v-if="errors.title" class="field-error">{{ errors.title }}</p>
          </div>
          <div>
            <span class="label">{{ t('postForm.content') }}</span>
            <ClientOnly>
              <RichEditor v-model="values.content" :placeholder="t('postForm.contentPlaceholder')" :invalid="!!errors.content" />
              <template #fallback><div class="h-80 rounded-xl border border-line bg-white" /></template>
            </ClientOnly>
            <p v-if="errors.content" class="field-error">{{ errors.content }}</p>
          </div>
          <div>
            <span class="label">{{ t('postForm.tags') }}</span>
            <TagPicker v-model="values.tags" />
          </div>
        </div>

        <div v-if="preview" class="card min-h-64 p-6 sm:p-10">
          <h2 class="text-3xl font-black">{{ values.title || t('postForm.untitled') }}</h2>
          <RichContent v-if="values.content" class="mt-6" :delta="values.content" />
          <p v-else class="mt-6 text-muted">{{ t('postForm.noContent') }}</p>
        </div>

        <div class="sticky bottom-0 -mx-4 flex justify-end gap-3 border-t border-line bg-paper/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
          <button type="button" class="btn btn-ghost" @click="back">{{ t('common.cancel') }}</button>
          <button type="submit" class="btn btn-primary min-w-28" :disabled="form.submitting.value">
            {{ form.submitting.value ? t('common.saving') : isEdit ? t('common.saveChanges') : t('common.publish') }}
          </button>
        </div>
      </form>
    </template>
  </div>
</template>
