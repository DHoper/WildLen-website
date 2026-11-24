<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowPathIcon, ArrowsPointingOutIcon, ExclamationTriangleIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { SpeciesRef } from '~/api'
import SpeciesPicker from '~/components/species/SpeciesPicker.vue'
import LocationPicker from '~/components/map/LocationPicker.vue'
import PlacePicker from '~/components/place/PlacePicker.vue'
import RichEditor from '~/components/form/RichEditor.vue'
import { PRECISIONS } from '~/utils/species'
import { sized } from '~/utils/image'
import { zoneAt, zonedToUtc } from '~/utils/light'
import { LIMITS, newKey, type EditorObservation, type EditorOuting, type EditorPhoto } from './editor'

/**
 * Editor for one outing of the batch upload: observations assembled from photo groups (drag a
 * photo onto another observation to merge, onto "new observation" to split, or tap photos and
 * use the move bar on touch screens), the outing-level fields set once, the checklist of species
 * recorded without photos, and notes. `mode="published"` edits only the outing's own fields.
 */
const outing = defineModel<EditorOuting>({ required: true })
const props = withDefaults(defineProps<{ photos: Record<string, EditorPhoto>; mode?: 'draft' | 'published'; index?: number; total?: number }>(), { mode: 'draft', index: 0, total: 1 })
const emit = defineEmits<{ discard: [photoKey: string] }>()
const { t } = useI18n()
const { speciesName } = useFormat()
const ui = useUiStore()
/** An observation holds at most 10 photos (the API limit); say so instead of failing later. */
const full = (ob: EditorObservation | undefined, adding = 1) => {
  if (ob && ob.photoKeys.length + adding > LIMITS.photosPerObservation) {
    ui.toast(t('outingEditor.observationFull', { max: LIMITS.photosPerObservation }))
    return true
  }
  return false
}

// ── time & place ──
const tz = computed(() => (outing.value.location.lat !== null && outing.value.location.lng !== null ? zoneAt(outing.value.location.lat, outing.value.location.lng, outing.value.startedAt) : null))
const zoned = (d: Date) => {
  const zone = tz.value?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d)
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? '00'
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`
}
const setTime = (which: 'startedAt' | 'endedAt', v: string) => {
  if (!v) return
  const [date, time] = v.split('T')
  outing.value[which] = tz.value ? zonedToUtc(date!, time!, tz.value.timeZone) : new Date(v)
}
const editLocation = ref(outing.value.location.lat === null)

// ── observations ──
const timeOf = (ob: EditorObservation) => ob.photoKeys.map((k) => props.photos[k]?.takenAt).find(Boolean) ?? ob.takenAt
const sorted = computed(() => [...outing.value.observations].sort((a, b) => (timeOf(a)?.getTime() ?? Infinity) - (timeOf(b)?.getTime() ?? Infinity)))
const hhmm = (d: Date | null) => (d ? zoned(d).slice(11) : '—')

const detach = (pk: string) => {
  outing.value.tray = outing.value.tray.filter((k) => k !== pk)
  for (const ob of outing.value.observations) ob.photoKeys = ob.photoKeys.filter((k) => k !== pk)
  outing.value.observations = outing.value.observations.filter((ob) => ob.photoKeys.length)
}
const blank = (photoKeys: string[]): EditorObservation => ({ key: newKey('obs'), photoKeys, species: null, title: '', takenAt: null, lat: null, lng: null, exif: null })
const moveTo = (pk: string, obsKey: string) => {
  const target = outing.value.observations.find((o) => o.key === obsKey)
  if (target?.photoKeys.includes(pk) || full(target)) return
  detach(pk)
  outing.value.observations.find((o) => o.key === obsKey)?.photoKeys.push(pk)
}
const toNew = (pk: string) => {
  detach(pk)
  outing.value.observations.push(blank([pk]))
}
const toTray = (pk: string) => {
  detach(pk)
  outing.value.tray.push(pk)
}
const merge = (src: string, dst: string) => {
  if (src === dst) return
  const a = outing.value.observations.find((o) => o.key === src)
  const b = outing.value.observations.find((o) => o.key === dst)
  if (!a || !b || full(b, a.photoKeys.length)) return
  b.photoKeys.push(...a.photoKeys)
  b.species ??= a.species
  b.title ||= a.title
  outing.value.observations = outing.value.observations.filter((o) => o.key !== src)
}
const split = (ob: EditorObservation) => {
  const rest = ob.photoKeys.slice(1)
  ob.photoKeys = ob.photoKeys.slice(0, 1)
  outing.value.observations.push(...rest.map((k) => blank([k])))
}
const removeObservation = (ob: EditorObservation) => {
  outing.value.tray.push(...ob.photoKeys)
  outing.value.observations = outing.value.observations.filter((o) => o.key !== ob.key)
}

// Drag and drop (mouse)
const over = ref<string | null>(null)
const onDragStart = (e: DragEvent, payload: string) => {
  e.dataTransfer?.setData('text/plain', payload)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
const onDrop = (e: DragEvent, target: string) => {
  over.value = null
  const data = e.dataTransfer?.getData('text/plain') ?? ''
  const [kind, key] = [data.slice(0, data.indexOf(':')), data.slice(data.indexOf(':') + 1)]
  if (!key) return
  if (kind === 'obs') {
    if (target === 'tray') removeObservation(outing.value.observations.find((o) => o.key === key)!)
    else if (target !== 'new') merge(key, target)
  } else if (kind === 'photo') {
    if (target === 'tray') toTray(key)
    else if (target === 'new') toNew(key)
    else moveTo(key, target)
  }
}

// Tap to select, then move (touch screens)
const selected = ref<string[]>([])
const toggle = (pk: string) => (selected.value = selected.value.includes(pk) ? selected.value.filter((k) => k !== pk) : [...selected.value, pk])
const moveTarget = ref('')
const applyMove = (target: string) => {
  const keys = [...selected.value]
  if (target === 'new') {
    for (const k of keys) detach(k)
    outing.value.observations.push(blank(keys))
  } else if (target === 'tray') keys.forEach(toTray)
  else keys.forEach((k) => moveTo(k, target))
  selected.value = []
  moveTarget.value = ''
}

// ── checklist (species without photos) ──
const adding = ref<SpeciesRef | null>(null)
const addSpecies = (s: SpeciesRef | null) => {
  if (s && !outing.value.checklist.some((c) => c.species.id === s.id)) outing.value.checklist.push({ species: s, count: null, heardOnly: false, note: '' })
  adding.value = null
}
const photographed = computed(() => new Set(outing.value.observations.flatMap((o) => (o.species ? [o.species.id] : []))))

const statusIcon = (p: EditorPhoto | undefined) => (p?.status === 'uploading' || p?.status === 'pending' ? 'uploading' : p?.status === 'error' ? 'error' : null)
</script>

<template>
  <section class="card overflow-hidden p-0" :aria-label="outing.title || t('outingEditor.untitled')">
    <header class="border-b border-line bg-paper-2/40 px-5 py-4">
      <p class="text-xs font-medium tracking-wider text-muted uppercase">
        <template v-if="total > 1">{{ t('outingEditor.nth', { n: index + 1, total }) }} · </template>{{ zoned(outing.startedAt).slice(0, 10) }}
        <template v-if="mode === 'draft'"> · {{ t('outingEditor.counts', { obs: outing.observations.length, photos: outing.observations.reduce((n, o) => n + o.photoKeys.length, 0) }, outing.observations.length) }}</template>
      </p>
      <input v-model="outing.title" class="mt-1 w-full bg-transparent font-serif text-2xl font-black outline-none placeholder:text-muted/60" maxlength="80" :placeholder="t('outingEditor.titlePlaceholder')" :aria-label="t('outingEditor.title')" />
    </header>

    <div class="grid lg:grid-cols-[minmax(0,1fr)_320px]">
      <div class="min-w-0 space-y-8 p-5">
        <!-- Observations -->
        <div v-if="mode === 'draft'">
          <div class="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 class="font-bold">{{ t('outingEditor.observations') }}</h3>
            <p class="text-xs text-muted">{{ t('outingEditor.observationsHint') }}</p>
          </div>

          <div v-if="selected.length" class="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-forest-800 px-4 py-2.5 text-sm text-paper shadow-lg">
            <span>{{ t('outingEditor.selected', { n: selected.length }) }}</span>
            <select v-model="moveTarget" class="rounded-lg bg-white/15 px-2 py-1 text-sm" :aria-label="t('outingEditor.moveTo')" @change="moveTarget && applyMove(moveTarget)">
              <option value="">{{ t('outingEditor.moveTo') }}</option>
              <option value="new">{{ t('outingEditor.toNew') }}</option>
              <option v-for="(ob, i) in sorted" :key="ob.key" :value="ob.key">{{ t('outingEditor.toObservation', { n: i + 1, name: ob.species ? speciesName(ob.species) : ob.title || '—' }) }}</option>
              <option value="tray">{{ t('outingEditor.toTray') }}</option>
            </select>
            <button type="button" class="ml-auto rounded-full p-1 hover:bg-white/10" :aria-label="t('common.cancel')" @click="selected = []"><XMarkIcon class="size-4" /></button>
          </div>

          <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div
              v-for="(ob, i) in sorted"
              :key="ob.key"
              class="flex flex-col rounded-xl border bg-white p-3 transition"
              :class="over === ob.key ? 'border-forest-500 ring-2 ring-forest-300' : 'border-line'"
              data-testid="observation"
              @dragover.prevent="over = ob.key"
              @dragleave="over === ob.key && (over = null)"
              @drop.prevent="onDrop($event, ob.key)"
            >
              <div class="flex items-center justify-between gap-2 text-xs text-muted">
                <span class="cursor-grab font-medium active:cursor-grabbing" draggable="true" :title="t('outingEditor.dragObservation')" @dragstart="onDragStart($event, `obs:${ob.key}`)">
                  #{{ i + 1 }} · {{ hhmm(timeOf(ob)) }} · {{ t('outingEditor.nPhotos', { n: ob.photoKeys.length }, ob.photoKeys.length) }}
                </span>
                <span class="flex gap-0.5">
                  <button v-if="ob.photoKeys.length > 1" type="button" class="rounded p-1 hover:bg-paper-2 hover:text-ink" :title="t('outingEditor.split')" :aria-label="t('outingEditor.split')" @click="split(ob)"><ArrowsPointingOutIcon class="size-4" /></button>
                  <button type="button" class="rounded p-1 hover:bg-rust-100 hover:text-rust-500" :title="t('outingEditor.removeObservation')" :aria-label="t('outingEditor.removeObservation')" @click="removeObservation(ob)"><TrashIcon class="size-4" /></button>
                </span>
              </div>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <div v-for="pk in ob.photoKeys" :key="pk" class="group relative">
                  <button
                    type="button"
                    draggable="true"
                    class="block overflow-hidden rounded-lg ring-2 transition"
                    :class="selected.includes(pk) ? 'ring-ochre-500' : 'ring-transparent'"
                    :aria-pressed="selected.includes(pk)"
                    :aria-label="t('outingEditor.selectPhoto')"
                    @dragstart="onDragStart($event, `photo:${pk}`)"
                    @click="toggle(pk)"
                  >
                    <img :src="photos[pk]?.imageId ? sized(photos[pk]!.preview, 240) : photos[pk]?.preview" alt="" class="size-16 object-cover" :class="statusIcon(photos[pk]) ? 'opacity-50' : ''" draggable="false" />
                    <ArrowPathIcon v-if="statusIcon(photos[pk]) === 'uploading'" class="absolute inset-0 m-auto size-5 animate-spin text-white drop-shadow" />
                    <ExclamationTriangleIcon v-else-if="statusIcon(photos[pk]) === 'error'" class="absolute inset-0 m-auto size-5 text-rust-500" />
                  </button>
                  <button type="button" class="absolute -top-1.5 -right-1.5 hidden rounded-full bg-ink/80 p-0.5 text-white group-hover:block" :aria-label="t('outingEditor.toTray')" @click="toTray(pk)"><XMarkIcon class="size-3" /></button>
                </div>
              </div>
              <SpeciesPicker v-model="ob.species" class="mt-3" />
              <input v-model="ob.title" class="input mt-2 h-9 text-sm" maxlength="40" :placeholder="ob.species ? speciesName(ob.species) : t('outingEditor.obsTitle')" :aria-label="t('outingEditor.obsTitle')" />
            </div>

            <div
              class="grid min-h-40 place-items-center rounded-xl border-2 border-dashed p-4 text-center text-sm text-muted transition"
              :class="over === 'new' ? 'border-forest-500 bg-forest-100/40' : 'border-line'"
              @dragover.prevent="over = 'new'"
              @dragleave="over === 'new' && (over = null)"
              @drop.prevent="onDrop($event, 'new')"
            >
              <span><PlusIcon class="mx-auto mb-1 size-5" />{{ t('outingEditor.dropNew') }}</span>
            </div>
          </div>

          <!-- Unassigned photos -->
          <div
            class="mt-4 rounded-xl border border-dashed p-3 transition"
            :class="over === 'tray' ? 'border-forest-500 bg-forest-100/40' : 'border-line'"
            @dragover.prevent="over = 'tray'"
            @dragleave="over === 'tray' && (over = null)"
            @drop.prevent="onDrop($event, 'tray')"
          >
            <p class="text-xs text-muted">{{ outing.tray.length ? t('outingEditor.tray', { n: outing.tray.length }) : t('outingEditor.trayEmpty') }}</p>
            <div v-if="outing.tray.length" class="mt-2 flex flex-wrap gap-1.5">
              <div v-for="pk in outing.tray" :key="pk" class="group relative">
                <button type="button" draggable="true" class="block overflow-hidden rounded-lg ring-2" :class="selected.includes(pk) ? 'ring-ochre-500' : 'ring-transparent'" :aria-label="t('outingEditor.selectPhoto')" @dragstart="onDragStart($event, `photo:${pk}`)" @click="toggle(pk)">
                  <img :src="photos[pk]?.imageId ? sized(photos[pk]!.preview, 240) : photos[pk]?.preview" alt="" class="size-14 object-cover" draggable="false" />
                </button>
                <button type="button" class="absolute -top-1.5 -right-1.5 hidden rounded-full bg-rust-500 p-0.5 text-white group-hover:block" :aria-label="t('outingEditor.discard')" @click="detach(pk); emit('discard', pk)"><XMarkIcon class="size-3" /></button>
              </div>
            </div>
          </div>
        </div>

        <!-- Checklist -->
        <div>
          <h3 class="font-bold">{{ t('outingEditor.checklist') }}</h3>
          <p class="mt-0.5 mb-3 text-xs text-muted">{{ mode === 'draft' ? t('outingEditor.checklistHint') : t('outingEditor.checklistHintPublished') }}</p>
          <ul v-if="outing.checklist.length" class="mb-3 divide-y divide-line rounded-xl border border-line bg-white text-sm">
            <li v-for="(c, i) in outing.checklist" :key="c.species.id" class="flex flex-wrap items-center gap-2 px-3 py-2">
              <span class="min-w-32 flex-1 font-medium">{{ speciesName(c.species) }}<span v-if="photographed.has(c.species.id)" class="ml-1.5 text-[11px] font-normal text-muted">{{ t('outingEditor.photographed') }}</span></span>
              <input v-model.number="c.count" type="number" min="1" class="input h-8 w-20 text-sm" :placeholder="t('outingEditor.count')" :aria-label="t('outingEditor.count')" />
              <label class="flex items-center gap-1.5 text-xs"><input v-model="c.heardOnly" type="checkbox" class="accent-forest-700" />{{ t('outingEditor.heardOnly') }}</label>
              <input v-model="c.note" class="input h-8 min-w-32 flex-1 text-sm" maxlength="200" :placeholder="t('outingEditor.note')" :aria-label="t('outingEditor.note')" />
              <button type="button" class="rounded p-1 text-muted hover:text-rust-500" :aria-label="t('common.remove')" @click="outing.checklist.splice(i, 1)"><XMarkIcon class="size-4" /></button>
            </li>
          </ul>
          <SpeciesPicker :model-value="adding" @update:model-value="addSpecies" />
        </div>

        <div>
          <h3 class="mb-2 font-bold">{{ t('outingEditor.notes') }}</h3>
          <RichEditor v-model="outing.notes" :placeholder="t('outingEditor.notesPlaceholder')" folder="photos" />
        </div>
      </div>

      <aside class="space-y-5 border-t border-line p-5 lg:border-t-0 lg:border-l">
        <div class="grid grid-cols-2 gap-2 lg:grid-cols-1">
          <label class="text-sm"><span class="label">{{ t('outingEditor.start') }}</span><input type="datetime-local" class="input h-10 text-sm" :value="zoned(outing.startedAt)" @change="setTime('startedAt', ($event.target as HTMLInputElement).value)" /></label>
          <label class="text-sm"><span class="label">{{ t('outingEditor.end') }}</span><input type="datetime-local" class="input h-10 text-sm" :value="zoned(outing.endedAt)" @change="setTime('endedAt', ($event.target as HTMLInputElement).value)" /></label>
          <p class="col-span-2 text-[11px] text-muted lg:col-span-1">{{ tz ? t('outingEditor.zone', { zone: `${tz.timeZone} (${tz.label})` }) : t('outingEditor.zoneUnknown') }}</p>
        </div>

        <div>
          <span class="label">{{ t('outingEditor.location') }}</span>
          <div v-if="!editLocation && outing.location.lat !== null" class="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm">
            <span class="min-w-0"><span class="block truncate font-medium">{{ outing.location.name || t('outingEditor.unnamed') }}</span><span class="font-mono text-[11px] text-muted">{{ outing.location.lat.toFixed(4) }}, {{ outing.location.lng!.toFixed(4) }}</span></span>
            <button type="button" class="shrink-0 text-xs font-medium text-forest-600 hover:underline" @click="editLocation = true">{{ t('common.edit') }}</button>
          </div>
          <ClientOnly v-else><LocationPicker v-model="outing.location" /></ClientOnly>
          <p v-if="outing.location.lat === null" class="mt-1.5 text-xs text-ochre-700">{{ t('outingEditor.noGps') }}</p>
        </div>

        <div>
          <span class="label">{{ t('placePicker.label') }}</span>
          <PlacePicker v-model="outing.place" :lat="outing.location.lat" :lng="outing.location.lng" />
        </div>

        <fieldset>
          <legend class="label">{{ t('photoForm.precision') }}</legend>
          <div class="space-y-1.5">
            <label v-for="key in PRECISIONS" :key="key" class="flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm" :class="outing.precision === key ? 'border-forest-600 bg-forest-100/50' : 'border-line'">
              <input v-model="outing.precision" type="radio" :name="`precision-${outing.key}`" :value="key" class="mt-0.5 accent-forest-700" />
              <span><b class="block font-medium">{{ t(`precision.${key}.label`) }}</b><span class="text-xs text-muted">{{ t(`precision.${key}.hint`) }}</span></span>
            </label>
          </div>
          <p class="mt-2 text-[11px] text-muted">{{ t('outingEditor.sensitiveNote') }}</p>
          <p v-if="mode === 'published'" class="mt-1.5 text-[11px] text-ochre-700">{{ t('outingEditor.precisionCascade') }}</p>
        </fieldset>
      </aside>
    </div>
  </section>
</template>
