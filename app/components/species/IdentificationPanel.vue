<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { CheckCircleIcon, ArrowsRightLeftIcon } from '@heroicons/vue/24/outline'
import type { Photo, SpeciesRef } from '~/api'
import AuthorLine from '~/components/content/AuthorLine.vue'
import QualityBadge from '~/components/content/QualityBadge.vue'
import SpeciesPicker from './SpeciesPicker.vue'
import StatusBadge from './StatusBadge.vue'

/**
 * Community identification: anyone can propose a species. Agreement between
 * observers promotes the record to "community confirmed".
 */
const props = defineProps<{ photo: Photo }>()

const auth = useAuthStore()
const ui = useUiStore()
const { photoApi } = useApi()
const { t } = useI18n()
const { speciesName } = useFormat()
const requireAuth = useRequireAuth()
const qc = useQueryClient()

const key = computed(() => ['identifications', props.photo.id])
const list = useQuery({ queryKey: key, queryFn: () => photoApi.identifications(props.photo.id), enabled: import.meta.client })
const mine = computed(() => list.data.value?.find((i) => i.author.id === auth.user?.id))

const editing = ref(false)
const choice = ref<SpeciesRef | null>(null)
const comment = ref('')
const sending = ref(false)

const start = () => {
  if (!requireAuth(t('identify.signIn'))) return
  choice.value = mine.value?.species ?? props.photo.species
  comment.value = mine.value?.comment ?? ''
  editing.value = true
}

const refresh = async () => {
  await Promise.all([qc.invalidateQueries({ queryKey: key.value }), qc.invalidateQueries({ queryKey: ['photo', props.photo.id] })])
}

const submit = async () => {
  if (!choice.value) return
  sending.value = true
  try {
    await photoApi.identify(props.photo.id, choice.value.id, comment.value.trim() || undefined)
    editing.value = false
    ui.toast(t('identify.submitted'))
    await refresh()
  } catch (err) {
    ui.toastError(err)
  } finally {
    sending.value = false
  }
}

const withdraw = async () => {
  try {
    await photoApi.withdrawIdentification(props.photo.id)
    ui.toast(t('identify.withdrawn'), 'info')
    await refresh()
  } catch (err) {
    ui.toastError(err)
  }
}
</script>

<template>
  <!-- Imported records are identified on their source; votes here would change nothing. -->
  <section v-if="photo.sourceName" class="card p-5" aria-labelledby="id-title">
    <div class="flex items-center justify-between gap-2">
      <h2 id="id-title" class="font-bold">{{ t('identify.title') }}</h2>
      <span class="rounded-full bg-forest-100 px-2.5 py-0.5 text-[11px] font-medium text-forest-700">{{ t('source.researchGrade', { source: photo.sourceName }) }}</span>
    </div>
    <p class="mt-2 text-sm leading-relaxed text-ink-soft">{{ t('source.identifiedOn', { source: photo.sourceName }) }}</p>
    <a v-if="photo.sourceUrl" :href="photo.sourceUrl" target="_blank" rel="noopener" class="btn btn-outline btn-sm mt-4 w-full">{{ t('source.suggestOnSource', { source: photo.sourceName }) }}</a>
  </section>
  <section v-else class="card p-5" aria-labelledby="id-title">
    <div class="flex items-center justify-between gap-2">
      <h2 id="id-title" class="font-bold">{{ t('identify.title') }}</h2>
      <QualityBadge :quality="photo.quality" show-casual />
    </div>
    <p class="mt-1.5 text-xs text-muted">{{ t('identify.desc') }}</p>

    <ul v-if="list.data.value?.length" class="mt-4 space-y-3">
      <li v-for="i in list.data.value" :key="i.id" class="rounded-xl bg-paper/70 p-3">
        <div class="flex items-center justify-between gap-2">
          <AuthorLine :author="i.author" :date="i.createdAt" :size="26" />
          <span class="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium" :class="i.agrees ? 'text-forest-600' : 'text-ochre-700'">
            <component :is="i.agrees ? CheckCircleIcon : ArrowsRightLeftIcon" class="size-4" />
            {{ i.agrees ? t('identify.agrees') : t('identify.differs') }}
          </span>
        </div>
        <NuxtLinkLocale :to="`/species/${i.species.id}`" class="mt-2 flex items-center gap-2 text-sm hover:text-forest-600">
          <StatusBadge :status="i.species.status" />
          <span class="font-medium">{{ speciesName(i.species) }}</span>
          <span class="truncate text-xs text-muted italic">{{ i.species.scientificName }}</span>
        </NuxtLinkLocale>
        <p v-if="i.comment" class="mt-1.5 text-xs leading-relaxed text-ink-soft">{{ i.comment }}</p>
      </li>
    </ul>
    <p v-else-if="!list.isPending.value" class="mt-4 text-sm text-muted">{{ t('identify.none') }}</p>

    <form v-if="editing" class="mt-4 space-y-3 border-t border-line pt-4" @submit.prevent="submit">
      <SpeciesPicker v-model="choice" />
      <textarea v-model="comment" rows="2" maxlength="300" class="input text-sm" :placeholder="t('identify.commentPlaceholder')" />
      <div class="flex justify-end gap-2">
        <button type="button" class="btn btn-ghost btn-sm" @click="editing = false">{{ t('common.cancel') }}</button>
        <button type="submit" class="btn btn-primary btn-sm" :disabled="!choice || sending">{{ t('identify.submit') }}</button>
      </div>
    </form>
    <div v-else class="mt-4 flex gap-2">
      <button type="button" class="btn btn-outline btn-sm flex-1" @click="start">{{ mine ? t('identify.update') : t('identify.suggest') }}</button>
      <button v-if="mine" type="button" class="btn btn-ghost btn-sm" @click="withdraw">{{ t('identify.withdraw') }}</button>
    </div>
  </section>
</template>
