<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { PresentationChartLineIcon } from '@heroicons/vue/24/outline'
import { CRITIQUE_ASPECTS, type CritiqueAspect, type Photo } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import Translatable from '~/components/content/Translatable.vue'

/**
 * Structured critique on a photo: community averages per aspect, individual reviews,
 * and (for others) a scoring form. The author can switch "critique requested" on/off.
 */
const props = defineProps<{ photo: Photo }>()
const { t } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const requireAuth = useRequireAuth()
const { timeAgo } = useFormat()
const { critiqueApi, photoApi } = useApi()

const list = useQuery({ queryKey: computed(() => ['critiques', props.photo.id]), queryFn: () => critiqueApi.list(props.photo.id), enabled: import.meta.client })
const isAuthor = computed(() => auth.user?.id === props.photo.author.id)
const mine = computed(() => list.data.value?.items.find((c) => c.mine))
const overall = computed(() => {
  const a = list.data.value?.averages
  if (!a || !list.data.value?.count) return null
  return Math.round((CRITIQUE_ASPECTS.reduce((s, k) => s + (a[k] ?? 0), 0) / CRITIQUE_ASPECTS.length) * 10) / 10
})
const visible = computed(() => props.photo.critiqueRequested || (list.data.value?.count ?? 0) > 0 || isAuthor.value)

const editing = ref(false)
const form = reactive<Record<CritiqueAspect, number> & { comment: string }>({ composition: 0, light: 0, focus: 0, moment: 0, comment: '' })
const start = () => {
  if (!requireAuth(t('critique.signIn'))) return
  Object.assign(form, mine.value ?? { composition: 0, light: 0, focus: 0, moment: 0, comment: '' })
  editing.value = true
}
const complete = computed(() => CRITIQUE_ASPECTS.every((k) => form[k] > 0) && [...form.comment.trim()].length >= 10)
const saving = ref(false)
const save = async () => {
  if (!complete.value) return
  saving.value = true
  try {
    await critiqueApi.save(props.photo.id, { composition: form.composition, light: form.light, focus: form.focus, moment: form.moment, comment: form.comment.trim() })
    editing.value = false
    ui.toast(t('critique.saved'))
    await qc.invalidateQueries({ queryKey: ['critiques', props.photo.id] })
    qc.invalidateQueries({ queryKey: ['photos'] })
  } catch (err) {
    ui.toastError(err)
  } finally {
    saving.value = false
  }
}
const remove = async () => {
  try {
    await critiqueApi.remove(props.photo.id)
    await qc.invalidateQueries({ queryKey: ['critiques', props.photo.id] })
  } catch (err) {
    ui.toastError(err)
  }
}
const toggleRequest = async () => {
  try {
    await photoApi.update(props.photo.id, { critiqueRequested: !props.photo.critiqueRequested })
    await qc.invalidateQueries({ queryKey: ['photo', props.photo.id] })
    ui.toast(props.photo.critiqueRequested ? t('critique.requestOff') : t('critique.requestOn'))
  } catch (err) {
    ui.toastError(err)
  }
}
</script>

<template>
  <section v-if="visible" id="critique" class="scroll-mt-24 rounded-[var(--radius-card)] border border-line bg-white p-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="flex items-center gap-2 text-lg font-bold"><PresentationChartLineIcon class="size-5 text-ochre-600" />{{ t('critique.title') }}</h2>
        <p class="mt-1 text-sm text-ink-soft">{{ photo.critiqueRequested ? t('critique.requested') : t('critique.notRequested') }}</p>
      </div>
      <button v-if="isAuthor" type="button" class="btn btn-outline btn-sm" @click="toggleRequest">{{ photo.critiqueRequested ? t('critique.stopRequest') : t('critique.request') }}</button>
      <button v-else-if="!editing && photo.critiqueRequested" type="button" class="btn btn-primary btn-sm" @click="start">{{ mine ? t('critique.edit') : t('critique.write') }}</button>
    </div>

    <!-- Averages -->
    <div v-if="list.data.value?.count" class="mt-6 grid gap-6 sm:grid-cols-[120px_minmax(0,1fr)]">
      <div class="text-center sm:border-r sm:border-line sm:pr-6">
        <p class="font-serif text-5xl font-black text-ochre-600">{{ overall?.toFixed(1) }}</p>
        <p class="mt-1 text-xs text-muted">{{ t('critique.overall', { n: list.data.value.count }) }}</p>
      </div>
      <dl class="space-y-2.5">
        <div v-for="k in CRITIQUE_ASPECTS" :key="k" class="grid grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
          <dt class="text-ink-soft">{{ t(`critique.aspects.${k}`) }}</dt>
          <dd class="h-2 overflow-hidden rounded-full bg-paper-2"><div class="h-full rounded-full bg-ochre-500" :style="{ width: `${((list.data.value.averages[k] ?? 0) / 5) * 100}%` }" /></dd>
          <dd class="text-right font-mono text-xs font-semibold">{{ list.data.value.averages[k]?.toFixed(1) }}</dd>
        </div>
      </dl>
    </div>

    <!-- Form -->
    <form v-if="editing" class="mt-6 space-y-4 rounded-xl bg-paper-2/50 p-4" @submit.prevent="save">
      <div v-for="k in CRITIQUE_ASPECTS" :key="k" class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm">
          <b>{{ t(`critique.aspects.${k}`) }}</b>
          <span class="ml-2 text-xs text-muted">{{ t(`critique.hints.${k}`) }}</span>
        </span>
        <div class="flex gap-1" role="radiogroup" :aria-label="t(`critique.aspects.${k}`)">
          <button
            v-for="n in 5"
            :key="n"
            type="button"
            role="radio"
            :aria-checked="form[k] === n"
            class="size-8 rounded-lg text-sm font-semibold transition"
            :class="form[k] >= n ? 'bg-ochre-500 text-white' : 'bg-white text-muted ring-1 ring-line hover:ring-ochre-300'"
            @click="form[k] = n"
          >
            {{ n }}
          </button>
        </div>
      </div>
      <textarea v-model="form.comment" rows="4" maxlength="1500" class="input" :placeholder="t('critique.placeholder')" />
      <div class="flex justify-end gap-2">
        <button type="button" class="btn btn-ghost btn-sm" @click="editing = false">{{ t('common.cancel') }}</button>
        <button type="submit" class="btn btn-primary btn-sm" :disabled="!complete || saving">{{ t('critique.submit') }}</button>
      </div>
    </form>

    <!-- Reviews -->
    <ul v-if="list.data.value?.items.length" class="mt-6 divide-y divide-line/70 border-t border-line/70">
      <li v-for="c in list.data.value.items" :key="c.id" class="flex gap-3 py-4">
        <UserAvatar :index="c.author.avatarIndex" :src="c.author.avatarUrl" :name="c.author.username" :size="32" />
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-x-2 text-sm">
            <NuxtLinkLocale :to="`/users/${c.author.id}`" class="font-semibold hover:text-forest-600">{{ c.author.username }}</NuxtLinkLocale>
            <span class="text-xs text-muted">{{ timeAgo(c.updatedAt) }}</span>
            <button v-if="c.mine" type="button" class="ml-auto text-xs text-muted hover:text-rust-600" @click="remove">{{ t('common.delete') }}</button>
          </p>
          <p class="mt-1 flex flex-wrap gap-1.5">
            <span v-for="k in CRITIQUE_ASPECTS" :key="k" class="rounded bg-paper-2 px-1.5 py-0.5 text-[11px] text-ink-soft">{{ t(`critique.aspects.${k}`) }} <b class="text-ink">{{ c[k] }}</b></span>
          </p>
          <Translatable v-slot="{ out }" :texts="[c.comment]" compact>
            <p class="mt-2 text-sm leading-relaxed whitespace-pre-line">{{ out[0] }}</p>
          </Translatable>
        </div>
      </li>
    </ul>
    <p v-else-if="list.data.value && !editing" class="mt-5 text-sm text-muted">{{ t('critique.none') }}</p>
  </section>
</template>
