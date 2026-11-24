<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { ArrowUpTrayIcon, CheckCircleIcon, DocumentTextIcon, ExclamationTriangleIcon, PhotoIcon } from '@heroicons/vue/24/outline'
import OutingEditor from '~/components/outing/OutingEditor.vue'
import { newKey, publishIssues, toInput, type EditorOuting, type EditorPhoto } from '~/components/outing/editor'
import { captureInstant, centroid, groupBursts, splitIntoOutings } from '~/utils/outing'
import { readPhotoMeta } from '~/utils/exif'
import { reverseGeocode } from '~/components/map/maplibre'
import { fmtMonthDay } from '~/utils/datetime'
import { zoneAt } from '~/utils/light'

/**
 * Batch upload: drop a card's worth of photos; they are split into outings (gaps > 4 h or
 * > 5 km) and observations (bursts), uploaded, saved as server-side drafts, and published
 * together. Drafts can be resumed later from /outings/:id/edit.
 */
definePageMeta({ middleware: 'auth' })
const { t, locale } = useI18n()
const localePath = useLocalePath()
const ui = useUiStore()
const qc = useQueryClient()
const { imageApi, outingApi, placeApi } = useApi()
useHead({ title: () => t('outingNew.title'), meta: [{ name: 'robots', content: 'noindex' }] })

const drafts = useQuery({ queryKey: ['outings', 'drafts'], queryFn: outingApi.drafts, enabled: import.meta.client })

const photos = reactive<Record<string, EditorPhoto>>({})
const outings = ref<EditorOuting[]>([])
const files = new Map<string, File>()
const reading = ref(false)
const dragging = ref(false)
const ethics = ref(false)
const publishing = ref(false)

// ── 1. Read, group ──
const addFiles = async (list: FileList | File[]) => {
  const picked = [...list].filter((f) => f.type.startsWith('image/'))
  if (!picked.length) return
  reading.value = true
  const fresh: EditorPhoto[] = []
  for (const file of picked) {
    const meta = await readPhotoMeta(file)
    const key = newKey('ph')
    files.set(key, file)
    fresh.push({
      key,
      preview: URL.createObjectURL(file),
      imageId: null,
      status: 'pending',
      takenAt: meta.takenAt ? captureInstant(meta.takenAt, meta.lat, meta.lng) : null,
      lat: meta.lat,
      lng: meta.lng,
      exif: meta.exif
    })
  }
  for (const p of fresh) photos[p.key] = p
  for (const group of splitIntoOutings(fresh)) outings.value.push(await buildOuting(group))
  reading.value = false
  upload(fresh.map((p) => p.key))
}

const buildOuting = async (group: EditorPhoto[]): Promise<EditorOuting> => {
  const times = group.flatMap((p) => (p.takenAt ? [p.takenAt.getTime()] : []))
  const startedAt = new Date(times.length ? Math.min(...times) : Date.now())
  const endedAt = new Date(times.length ? Math.max(...times) : Date.now())
  const c = centroid(group)
  let name = ''
  let place: EditorOuting['place'] = null
  if (c) {
    const match = await placeApi.match(c.lat, c.lng).catch(() => null)
    const inside = match?.inside.filter((p) => p.status === 'CURATED') ?? []
    if (inside.length === 1) place = { id: inside[0]!.id, slug: inside[0]!.slug, name: inside[0]!.name, latitude: inside[0]!.latitude, longitude: inside[0]!.longitude }
    name = place?.name ?? (await reverseGeocode(c.lat, c.lng, locale.value).catch(() => null)) ?? ''
  }
  return {
    key: newKey('outing'),
    outingId: null,
    title: name ? `${name} ${fmtMonthDay(startedAt, locale.value, c ? zoneAt(c.lat, c.lng, startedAt).timeZone : undefined)}` : '',
    location: { name, lat: c?.lat ?? null, lng: c?.lng ?? null },
    place,
    precision: 'EXACT',
    startedAt,
    endedAt,
    observations: groupBursts(group).map((burst) => ({ key: newKey('obs'), photoKeys: burst.map((p) => p.key), species: null, title: '', takenAt: null, lat: null, lng: null, exif: null })),
    tray: [],
    checklist: [],
    notes: null
  }
}

const onDrop = (e: DragEvent) => {
  dragging.value = false
  if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files)
}
const onPick = (e: Event) => {
  const input = e.target as HTMLInputElement
  if (input.files?.length) addFiles(input.files)
  input.value = ''
}

// ── 2. Upload (10 files per request, two requests at a time) ──
const queue: string[] = []
let active = 0
const upload = (keys: string[]) => {
  queue.push(...keys)
  pump()
}
const pump = () => {
  while (active < 2 && queue.length) {
    const batch = queue.splice(0, 10).filter((k) => photos[k])
    if (!batch.length) continue
    active++
    for (const k of batch) photos[k]!.status = 'uploading'
    imageApi
      .upload(
        batch.map((k) => files.get(k)!),
        'photos'
      )
      .then((imgs) => batch.forEach((k, i) => Object.assign(photos[k]!, { imageId: imgs[i]?.id ?? null, status: imgs[i] ? 'done' : 'error' })))
      .catch(() => batch.forEach((k) => (photos[k]!.status = 'error')))
      .finally(() => {
        active--
        pump()
      })
  }
}
const uploadedAll = computed(() => Object.values(photos).every((p) => p.status === 'done' || p.status === 'error'))
const counts = computed(() => ({
  done: Object.values(photos).filter((p) => p.status === 'done').length,
  total: Object.keys(photos).length,
  failed: Object.values(photos).filter((p) => p.status === 'error').length
}))
const retryFailed = () => upload(Object.values(photos).filter((p) => p.status === 'error').map((p) => p.key))

// ── 3. Drafts on the server (created once an outing has a location and its uploads are done) ──
const saving = ref<Record<string, 'saving' | 'saved' | 'error'>>({})
const readyToSave = (o: EditorOuting) => o.location.lat !== null && !!o.location.name.trim() && [...o.title.trim()].length >= 2 && uploadedAll.value
const save = async (o: EditorOuting) => {
  if (!readyToSave(o)) return
  saving.value[o.key] = 'saving'
  try {
    const body = toInput(o, photos, true)
    if (o.outingId) await outingApi.update(o.outingId, body)
    else o.outingId = (await outingApi.create(body)).id
    saving.value[o.key] = 'saved'
  } catch (err) {
    saving.value[o.key] = 'error'
    throw err
  }
}
let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => JSON.stringify(outings.value.map((o) => toInput(o, photos, true))) + uploadedAll.value,
  () => {
    clearTimeout(timer)
    timer = setTimeout(() => outings.value.forEach((o) => save(o).catch(() => {})), 2500)
  }
)
onBeforeUnmount(() => {
  clearTimeout(timer)
  for (const p of Object.values(photos)) if (!p.imageId) URL.revokeObjectURL(p.preview)
})
const dirty = computed(() => outings.value.length > 0 && !publishing.value)
useLeaveGuard(dirty)

const discard = (key: string) => {
  const p = photos[key]
  if (p && !p.imageId) URL.revokeObjectURL(p.preview)
  Reflect.deleteProperty(photos, key)
}
const removeOuting = async (o: EditorOuting) => {
  const ok = await ui.confirm({ title: t('outingNew.removeTitle'), message: t('outingNew.removeMessage'), confirmText: t('common.delete'), danger: true })
  if (!ok) return
  if (o.outingId) await outingApi.remove(o.outingId).catch(() => {})
  outings.value = outings.value.filter((x) => x.key !== o.key)
}

// ── 4. Publish ──
const issues = computed(() => outings.value.map((o) => publishIssues(o, photos)))
const blocked = computed(() => !ethics.value || !uploadedAll.value || issues.value.some((i) => i.length))
const publishAll = async () => {
  if (blocked.value) return
  publishing.value = true
  clearTimeout(timer)
  try {
    const ids: number[] = []
    for (const o of outings.value) {
      await save(o)
      await outingApi.publish(o.outingId!)
      ids.push(o.outingId!)
    }
    await qc.invalidateQueries({ queryKey: ['photos'] })
    qc.invalidateQueries({ queryKey: ['outings'] })
    ui.toast(t('outingNew.published', { n: ids.length }, ids.length))
    outings.value = []
    navigateTo(localePath(`/outings/${ids[0]}`))
  } catch (err) {
    ui.toastError(err)
  } finally {
    publishing.value = false
  }
}
const totalObservations = computed(() => outings.value.reduce((n, o) => n + o.observations.length, 0))
</script>

<template>
  <div class="container-page max-w-6xl py-10">
    <p class="eyebrow">{{ t('outingNew.eyebrow') }}</p>
    <h1 class="mt-2 text-3xl font-black">{{ t('outingNew.title') }}</h1>
    <p class="mt-2 max-w-2xl text-ink-soft">{{ t('outingNew.intro') }}</p>

    <div v-if="drafts.data.value?.length && !outings.length" class="mt-6 rounded-xl border border-line bg-white p-4">
      <p class="flex items-center gap-2 text-sm font-semibold"><DocumentTextIcon class="size-4" />{{ t('outingNew.drafts') }}</p>
      <ul class="mt-2 divide-y divide-line text-sm">
        <li v-for="d in drafts.data.value" :key="d.id" class="flex items-center justify-between gap-3 py-2">
          <span class="min-w-0 truncate">{{ d.title }} <span class="text-xs text-muted">· {{ t('outingNew.draftObs', { n: d.observationCount }, d.observationCount) }}</span></span>
          <NuxtLinkLocale :to="`/outings/${d.id}/edit`" class="btn btn-outline btn-sm shrink-0">{{ t('outingNew.resume') }}</NuxtLinkLocale>
        </li>
      </ul>
    </div>

    <label
      class="mt-8 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition"
      :class="[dragging ? 'border-forest-500 bg-forest-100/50' : 'border-line bg-white hover:border-forest-300', outings.length ? 'py-6' : 'py-16']"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <ArrowUpTrayIcon class="size-8 text-forest-500" />
      <span class="mt-3 font-semibold">{{ outings.length ? t('outingNew.dropMore') : t('outingNew.drop') }}</span>
      <span class="mt-1 max-w-md text-sm text-muted">{{ t('outingNew.dropHint') }}</span>
      <span class="mt-3 max-w-lg text-xs text-muted/80">{{ t('outingNew.rules') }}</span>
      <input type="file" accept="image/*" multiple class="sr-only" data-testid="outing-files" @change="onPick" />
    </label>
    <p v-if="reading" class="mt-3 text-sm text-muted">{{ t('outingNew.reading') }}</p>

    <template v-if="outings.length">
      <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-forest-100/60 px-5 py-3 text-sm text-forest-800" data-testid="outing-summary">
        <span>{{ t('outingNew.summary', { outings: outings.length, obs: totalObservations, photos: counts.total }) }}</span>
        <span class="flex items-center gap-1.5"><PhotoIcon class="size-4" />{{ t('outingNew.uploaded', { done: counts.done, total: counts.total }) }}</span>
        <button v-if="counts.failed" type="button" class="font-medium text-rust-600 underline" @click="retryFailed">{{ t('outingNew.retry', { n: counts.failed }) }}</button>
      </div>

      <div class="mt-6 space-y-8">
        <div v-for="(o, i) in outings" :key="o.key">
          <OutingEditor v-model="outings[i]!" :photos="photos" :index="i" :total="outings.length" @discard="discard" />
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <span class="text-muted">
              <template v-if="saving[o.key] === 'saving'">{{ t('outingNew.saving') }}</template>
              <template v-else-if="saving[o.key] === 'saved'"><CheckCircleIcon class="inline size-4 text-forest-600" /> {{ t('outingNew.saved') }}</template>
              <template v-else-if="saving[o.key] === 'error'">{{ t('outingNew.saveFailed') }}</template>
              <template v-else-if="!readyToSave(o)">{{ t('outingNew.notSavedYet') }}</template>
            </span>
            <button type="button" class="text-muted hover:text-rust-500" @click="removeOuting(o)">{{ t('outingNew.removeOuting') }}</button>
          </div>
          <ul v-if="issues[i]?.length" class="mt-2 space-y-1 rounded-lg bg-ochre-100/60 px-4 py-2 text-xs text-ochre-800">
            <li v-for="(iss, j) in issues[i]" :key="j" class="flex items-center gap-1.5"><ExclamationTriangleIcon class="size-3.5 shrink-0" />{{ t(iss.key, iss.params ?? {}) }}</li>
          </ul>
        </div>
      </div>

      <div class="sticky bottom-0 -mx-4 mt-10 flex flex-wrap items-center justify-end gap-4 border-t border-line bg-paper/95 px-4 py-4 backdrop-blur sm:mx-0 sm:px-0">
        <label class="mr-auto flex max-w-xl cursor-pointer gap-2.5 text-sm">
          <input v-model="ethics" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" />
          <span class="[&_a]:text-forest-600 [&_a]:underline" v-html="t('photoForm.ethics', { href: localePath('/guidelines') })" />
        </label>
        <button type="button" class="btn btn-primary min-w-40" :disabled="blocked || publishing" data-testid="publish-outings" @click="publishAll">
          {{ publishing ? t('common.saving') : t('outingNew.publish', { n: outings.length }, outings.length) }}
        </button>
      </div>
    </template>
  </div>
</template>
