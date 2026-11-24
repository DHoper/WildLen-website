<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { PlusIcon, XMarkIcon } from '@heroicons/vue/24/outline'

definePageMeta({ middleware: 'auth' })

const qc = useQueryClient()
const ui = useUiStore()
const { t } = useI18n()
const localePath = useLocalePath()
const { pollApi } = useApi()
const { formatDateTime } = useFormat()

const DURATIONS = [1, 3, 7, 14, 30]

const form = useForm(
  { title: '', description: '', days: 7, options: ['', ''] },
  {
    title: (v) =>
      len(v) < 4
        ? t('pollForm.errors.titleMin')
        : len(v) > 80
          ? t('pollForm.errors.titleMax')
          : undefined,
    description: (v) => (len(v) > 500 ? t('pollForm.errors.descMax') : undefined),
    options: (v) => {
      const opts = (v as string[]).map((o) => o.trim())
      if (opts.some((o) => !o)) return t('pollForm.errors.emptyOption')
      if (new Set(opts).size !== opts.length) return t('pollForm.errors.duplicate')
    }
  }
)
const { values, errors } = form
const back = useBack('/community/polls')
const dirty = ref(false)
watch(
  () => JSON.stringify(values),
  () => (dirty.value = true)
)
useLeaveGuard(dirty)
watch(
  () => [values.title, values.description, [...values.options]],
  () => form.submitted.value && form.validate()
)

const endsAt = computed(() => new Date(Date.now() + values.days * 86400_000))
const addOption = () => values.options.length < 8 && values.options.push('')
const removeOption = (i: number) => values.options.length > 2 && values.options.splice(i, 1)

const save = () =>
  form.submit(async (v) => {
    const { id } = await pollApi.create({
      title: v.title.trim(),
      description: v.description.trim() || undefined,
      endsAt: endsAt.value.toISOString(),
      options: v.options.map((o) => o.trim())
    })
    dirty.value = false
    qc.invalidateQueries({ queryKey: ['polls'] })
    ui.toast(t('pollForm.created'))
    navigateTo(localePath(`/community/polls/${id}`))
  })

useHead({ title: () => t('pollForm.title'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="container-page max-w-2xl py-10">
    <p class="eyebrow">{{ t('community.eyebrow') }}</p>
    <h1 class="mt-2 text-3xl font-black">{{ t('pollForm.title') }}</h1>
    <p class="mt-2 text-ink-soft">{{ t('pollForm.intro') }}</p>

    <form class="card mt-8 space-y-7 p-6 sm:p-8" novalidate @submit.prevent="save">
      <div>
        <label class="label" for="title">{{ t('pollForm.question') }}</label>
        <input
          id="title"
          v-model="values.title"
          class="input"
          :class="{ 'input-error': errors.title }"
          maxlength="80"
          :placeholder="t('pollForm.questionPlaceholder')"
        />
        <p v-if="errors.title" class="field-error">{{ errors.title }}</p>
      </div>
      <div>
        <label class="label" for="desc">{{ t('pollForm.description') }}</label>
        <textarea id="desc" v-model="values.description" rows="3" class="input" maxlength="500" />
        <p v-if="errors.description" class="field-error">{{ errors.description }}</p>
      </div>
      <div>
        <span class="label">{{ t('pollForm.options') }}</span>
        <div class="space-y-2">
          <div v-for="(_, i) in values.options" :key="i" class="flex gap-2">
            <span
              class="grid size-10 shrink-0 place-items-center rounded-xl bg-paper-2 text-sm font-medium text-muted"
              >{{ i + 1 }}</span
            >
            <input
              v-model="values.options[i]"
              class="input"
              maxlength="60"
              :placeholder="t('pollForm.option', { n: i + 1 })"
              :aria-label="t('pollForm.option', { n: i + 1 })"
            />
            <button
              v-if="values.options.length > 2"
              type="button"
              class="rounded-full p-2 text-muted hover:bg-paper-2"
              :aria-label="t('pollForm.removeOption')"
              @click="removeOption(i)"
            >
              <XMarkIcon class="size-5" />
            </button>
          </div>
        </div>
        <p v-if="errors.options" class="field-error">{{ errors.options }}</p>
        <button
          v-if="values.options.length < 8"
          type="button"
          class="btn btn-ghost btn-sm mt-3"
          @click="addOption"
        >
          <PlusIcon class="size-4" /> {{ t('pollForm.addOption') }}
        </button>
      </div>
      <div>
        <span class="label">{{ t('pollForm.duration') }}</span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="d in DURATIONS"
            :key="d"
            type="button"
            class="rounded-full px-4 py-2 text-sm font-medium ring-1 transition"
            :class="
              values.days === d
                ? 'bg-forest-800 text-paper ring-forest-800'
                : 'bg-white ring-line hover:ring-forest-300'
            "
            @click="values.days = d"
          >
            {{ t(`pollForm.durations.${d}`) }}
          </button>
        </div>
        <ClientOnly
          ><p class="mt-2 text-xs text-muted">
            {{ t('pollForm.endsOn', { date: formatDateTime(endsAt.toISOString()) }) }}
          </p></ClientOnly
        >
      </div>
      <div class="flex justify-end gap-3 border-t border-line pt-6">
        <button type="button" class="btn btn-ghost" @click="back">{{ t('common.cancel') }}</button>
        <button type="submit" class="btn btn-primary" :disabled="form.submitting.value">
          {{ form.submitting.value ? t('pollForm.creating') : t('pollForm.title') }}
        </button>
      </div>
    </form>
  </div>
</template>
