<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { CameraIcon, ShieldExclamationIcon, SparklesIcon } from '@heroicons/vue/24/outline'
import type { Exif, ImageRef, LocationPrecision, PhotoLicense, SpeciesRef } from '~/api'
import ImageUploader from './ImageUploader.vue'
import LocationPicker, { type PickedLocation } from '~/components/map/LocationPicker.vue'
import SpeciesPicker from '~/components/species/SpeciesPicker.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PlacePicker, { type PlaceOption } from '~/components/place/PlacePicker.vue'
import { exifSummary, readPhotoMeta } from '~/utils/exif'
import { PRECISIONS } from '~/utils/species'

/** Create (no `id`) or edit an observation. */
const props = defineProps<{ id?: number }>()
const isEdit = computed(() => props.id !== undefined)

const qc = useQueryClient()
const auth = useAuthStore()
const ui = useUiStore()
const { t } = useI18n()
const localePath = useLocalePath()
const { photoApi, tripApi, placeApi } = useApi()
const { speciesName, licenseLabel } = useFormat()
const route = useRoute()
const LICENSES: PhotoLicense[] = ['ALL_RIGHTS_RESERVED', 'CC_BY', 'CC_BY_NC', 'CC0']

const loading = ref(isEdit.value)
const forbidden = ref(false)

/** yyyy-MM-ddTHH:mm in local time, for <input type="datetime-local"> */
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const nowInput = ref('')
onMounted(() => (nowInput.value = toLocalInput(new Date())))

const len = (s: unknown) => (typeof s === 'string' ? [...s.trim()].length : 0)
const form = useForm(
  {
    images: [] as ImageRef[],
    title: '',
    description: '',
    species: null as SpeciesRef | null,
    takenAt: '',
    exif: null as Exif | null,
    location: { name: '', lat: null, lng: null } as PickedLocation,
    precision: 'EXACT' as LocationPrecision,
    place: null as PlaceOption | null,
    captive: false,
    license: 'ALL_RIGHTS_RESERVED' as PhotoLicense,
    critique: false,
    tripId: 0,
    ethics: false
  },
  {
    images: (v) => ((v as ImageRef[]).length ? undefined : t('photoForm.errors.images')),
    title: (v) => (len(v) < 2 ? t('photoForm.errors.titleMin') : len(v) > 40 ? t('photoForm.errors.titleMax') : undefined),
    description: (v) => (len(v) < 10 ? t('photoForm.errors.descMin') : len(v) > 1000 ? t('photoForm.errors.descMax') : undefined),
    takenAt: (v) => (v && new Date(v as string) > new Date() ? t('photoForm.errors.future') : undefined),
    location: (v) => {
      const loc = v as PickedLocation
      if (loc.lat === null || loc.lng === null) return t('photoForm.errors.pickLocation')
      if (!loc.name.trim()) return t('photoForm.errors.locationName')
    },
    ethics: (v) => (isEdit.value || v ? undefined : t('photoForm.ethicsRequired'))
  }
)
const { values, errors } = form
const back = useBack('/gallery')

const dirty = ref(false)
watch(() => JSON.stringify(values), () => !loading.value && (dirty.value = true))
useLeaveGuard(dirty)
watch(() => ({ ...values }), () => form.submitted.value && form.validate(), { deep: true })

// Sensitive species can't be shown at an exact location (the API enforces this too).
const sensitive = computed(() => !!values.species?.sensitive)
watch(sensitive, (s) => s && values.precision === 'EXACT' && (values.precision = 'APPROX'))

// Picking a place fills an empty location with the place itself.
watch(
  () => values.place,
  (p) => {
    if (!p) return
    if (values.location.lat === null && p.latitude !== undefined && p.longitude !== undefined) values.location = { name: p.name, lat: p.latitude, lng: p.longitude }
    else if (!values.location.name.trim()) values.location = { ...values.location, name: p.name }
  }
)
// Coming from a place page (?place=slug): start with that place.
onMounted(async () => {
  const slug = typeof route.query.place === 'string' ? route.query.place : ''
  if (props.id || !slug) return
  const p = (await placeApi.list().catch(() => [])).find((x) => x.slug === slug)
  if (p) values.place = { id: p.id, slug: p.slug, name: p.name, latitude: p.latitude, longitude: p.longitude }
})

// ── Auto-fill from the first photo's EXIF (only fields the user hasn't filled) ──
const autofilled = ref<string[]>([])
const onFilesPicked = async (files: File[]) => {
  if (!files[0]) return
  const meta = await readPhotoMeta(files[0])
  const filled: string[] = []
  if (meta.takenAt && !values.takenAt) {
    values.takenAt = toLocalInput(meta.takenAt)
    filled.push(t('photoForm.fields.takenAt'))
  }
  if (meta.lat !== null && meta.lng !== null && values.location.lat === null) {
    values.location = { ...values.location, lat: meta.lat, lng: meta.lng }
    filled.push(t('photoForm.fields.location'))
  }
  if (meta.exif && !values.exif) {
    values.exif = meta.exif
    filled.push(t('photoForm.fields.camera'))
  }
  if (filled.length) autofilled.value = filled
}

onMounted(async () => {
  if (!props.id) return
  try {
    const p = await photoApi.get(props.id)
    if (!auth.canEdit(p.author.id)) {
      forbidden.value = true
      return
    }
    Object.assign(values, {
      images: p.images,
      title: p.title,
      description: p.description,
      species: p.species,
      takenAt: p.takenAt ? toLocalInput(new Date(p.takenAt)) : '',
      exif: p.exif,
      location: { name: p.locationName, lat: p.latitude, lng: p.longitude },
      precision: p.locationPrecision,
      place: p.place ? { id: p.place.id, slug: p.place.slug, name: p.place.name } : null,
      captive: !!p.captive,
      license: p.license ?? 'ALL_RIGHTS_RESERVED',
      critique: !!p.critiqueRequested,
      tripId: p.trip?.id ?? 0
    })
    await nextTick()
  } catch (err) {
    ui.toastError(err)
    navigateTo(localePath('/gallery'), { replace: true })
  } finally {
    loading.value = false
  }
})


const trips = useQuery({ queryKey: ['trips', 'attachable'], queryFn: tripApi.attachable, enabled: import.meta.client && auth.isLoggedIn })

const save = () =>
  form.submit(async (v) => {
    const body = {
      title: v.title.trim(),
      description: v.description.trim(),
      locationName: v.location.name.trim(),
      latitude: v.location.lat!,
      longitude: v.location.lng!,
      imageIds: v.images.map((i) => i.id),
      speciesId: v.species?.id ?? null,
      takenAt: v.takenAt ? new Date(v.takenAt).toISOString() : null,
      exif: v.exif,
      locationPrecision: v.precision,
      critiqueRequested: v.critique,
      tripId: v.tripId || null,
      placeId: v.place?.id ?? null,
      captive: v.captive,
      license: v.license
    }
    const { id } = props.id ? await photoApi.update(props.id, body) : await photoApi.create(body)
    dirty.value = false
    await qc.invalidateQueries({ queryKey: ['photos'] })
    qc.invalidateQueries({ queryKey: ['species'] })
    qc.removeQueries({ queryKey: ['photo', id] })
    ui.toast(isEdit.value ? t('photoForm.updated') : t('photoForm.published'))
    navigateTo(localePath(`/gallery/${id}`))
  })
</script>

<template>
  <div class="container-page max-w-4xl py-10">
    <StateBlock v-if="forbidden" kind="error" :title="t('photoForm.noPermission')" />
    <template v-else>
      <p class="eyebrow">{{ t('photoForm.eyebrow') }}</p>
      <h1 class="mt-2 text-3xl font-black">{{ isEdit ? t('photoForm.titleEdit') : t('photoForm.titleNew') }}</h1>
      <p class="mt-2 text-ink-soft">{{ t('photoForm.intro') }}</p>

      <div v-if="loading" class="mt-10 h-96 animate-pulse rounded-2xl bg-paper-2" />
      <form v-else class="mt-10 space-y-10" novalidate @submit.prevent="save">
        <section>
          <h2 class="mb-1 text-lg font-bold">{{ t('photoForm.photos') }}</h2>
          <p class="mb-4 text-sm text-muted">{{ t('photoForm.photosHint') }}</p>
          <ImageUploader v-model="values.images" :invalid="!!errors.images" @files-picked="onFilesPicked" />
          <p v-if="errors.images" class="field-error">{{ errors.images }}</p>
          <p v-if="autofilled.length" class="mt-3 flex items-center gap-2 rounded-xl bg-forest-100/70 px-4 py-2.5 text-sm text-forest-700">
            <SparklesIcon class="size-4 shrink-0" /> {{ t('photoForm.autofilled', { fields: autofilled.join(', ') }) }}
          </p>
        </section>

        <section class="space-y-5">
          <h2 class="text-lg font-bold">{{ t('photoForm.observation') }}</h2>
          <div>
            <span class="label">{{ t('photoForm.species') }}</span>
            <SpeciesPicker v-model="values.species" />
            <p class="mt-1.5 text-xs text-muted">{{ t('photoForm.speciesHint') }}</p>
          </div>
          <div>
            <label class="label" for="title">{{ t('photoForm.titleLabel') }}</label>
            <input id="title" v-model="values.title" class="input" :class="{ 'input-error': errors.title }" maxlength="40" :placeholder="t('photoForm.titlePlaceholder')" />
            <p v-if="errors.title" class="field-error">{{ errors.title }}</p>
          </div>
          <div>
            <div class="flex justify-between">
              <label class="label" for="description">{{ t('photoForm.story') }}</label>
              <span class="text-xs text-muted">{{ t('common.remaining', { n: len(values.description), max: 1000 }) }}</span>
            </div>
            <textarea id="description" v-model="values.description" rows="5" class="input" :class="{ 'input-error': errors.description }" maxlength="1000" :placeholder="t('photoForm.storyPlaceholder')" />
            <p v-if="errors.description" class="field-error">{{ errors.description }}</p>
          </div>
          <div class="grid gap-5 sm:grid-cols-2">
            <div>
              <label class="label" for="takenAt">{{ t('photoForm.takenAt') }}</label>
              <input id="takenAt" v-model="values.takenAt" type="datetime-local" class="input" :class="{ 'input-error': errors.takenAt }" :max="nowInput || undefined" />
              <p v-if="errors.takenAt" class="field-error">{{ errors.takenAt }}</p>
            </div>
            <div>
              <span class="label">{{ t('photoForm.camera') }}</span>
              <div class="flex h-[42px] items-center gap-2 rounded-xl border border-dashed border-line px-4 text-sm text-ink-soft">
                <CameraIcon class="size-4 shrink-0 text-muted" />
                <span v-if="values.exif" class="truncate">{{ values.exif.camera }}<template v-if="exifSummary(values.exif)"> · {{ exifSummary(values.exif) }}</template></span>
                <span v-else class="text-muted">{{ t('photoForm.cameraEmpty') }}</span>
                <button v-if="values.exif" type="button" class="ml-auto shrink-0 text-xs text-muted hover:text-rust-500" @click="values.exif = null">{{ t('common.remove') }}</button>
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2 class="mb-4 text-lg font-bold">{{ t('photoForm.location') }}</h2>
          <ClientOnly>
            <LocationPicker v-model="values.location" :invalid="!!errors.location" />
          </ClientOnly>
          <p v-if="errors.location" class="field-error">{{ errors.location }}</p>

          <div class="mt-6">
            <span class="label">{{ t('placePicker.label') }}</span>
            <ClientOnly><PlacePicker v-model="values.place" :lat="values.location.lat" :lng="values.location.lng" /></ClientOnly>
          </div>

          <fieldset class="mt-6">
            <legend class="label">{{ t('photoForm.precision') }}</legend>
            <div class="grid gap-2 sm:grid-cols-3">
              <label
                v-for="key in PRECISIONS"
                :key="key"
                class="flex cursor-pointer flex-col gap-1 rounded-xl border-2 p-3.5 transition"
                :class="[
                  values.precision === key ? 'border-forest-600 bg-forest-100/50' : 'border-line hover:border-forest-300',
                  key === 'EXACT' && sensitive ? 'pointer-events-none opacity-40' : ''
                ]"
              >
                <span class="flex items-center gap-2 text-sm font-medium">
                  <input v-model="values.precision" type="radio" name="precision" :value="key" :disabled="key === 'EXACT' && sensitive" class="accent-forest-700" />
                  {{ t(`precision.${key}.label`) }}
                </span>
                <span class="pl-5 text-xs text-muted">{{ t(`precision.${key}.hint`) }}</span>
              </label>
            </div>
            <p v-if="sensitive && values.species" class="mt-3 flex gap-2 rounded-xl bg-ochre-100/70 px-4 py-2.5 text-sm text-ochre-700">
              <ShieldExclamationIcon class="size-5 shrink-0" /> {{ t('photoForm.sensitiveLocked', { name: speciesName(values.species) }) }}
            </p>
          </fieldset>
        </section>

        <section class="space-y-3">
          <h2 class="text-lg font-bold">{{ t('photoForm.recordAndRights') }}</h2>
          <label class="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-4 text-sm">
            <input v-model="values.captive" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" />
            <span><b class="block">{{ t('photoForm.captive') }}</b><span class="text-ink-soft">{{ t('photoForm.captiveHint') }}</span></span>
          </label>
          <div class="rounded-xl border border-line bg-white p-4 text-sm">
            <label class="font-semibold" for="license">{{ t('photoForm.license') }}</label>
            <p class="text-ink-soft">{{ t('photoForm.licenseHint') }}</p>
            <select id="license" v-model="values.license" class="input mt-2">
              <option v-for="l in LICENSES" :key="l" :value="l">{{ licenseLabel(l) }}</option>
            </select>
          </div>
          <label class="flex cursor-pointer gap-3 rounded-xl border border-line bg-white p-4 text-sm">
            <input v-model="values.critique" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" />
            <span><b class="block">{{ t('photoForm.critique') }}</b><span class="text-ink-soft">{{ t('photoForm.critiqueHint') }}</span></span>
          </label>
          <div v-if="trips.data.value?.length || values.tripId" class="rounded-xl border border-line bg-white p-4 text-sm">
            <label class="font-semibold" for="trip">{{ t('photoForm.trip') }}</label>
            <p class="text-ink-soft">{{ t('photoForm.tripHint') }}</p>
            <select id="trip" v-model.number="values.tripId" class="input mt-2">
              <option :value="0">{{ t('photoForm.noTrip') }}</option>
              <option v-for="trip in trips.data.value ?? []" :key="trip.id" :value="trip.id">{{ trip.title }}</option>
            </select>
          </div>
        </section>

        <label v-if="!isEdit" class="flex cursor-pointer gap-3 rounded-xl border p-4 text-sm" :class="errors.ethics ? 'border-rust-500 bg-rust-100/30' : 'border-line bg-white'">
          <input v-model="values.ethics" type="checkbox" class="mt-0.5 size-4 shrink-0 accent-forest-700" />
          <span class="[&_a]:text-forest-600 [&_a]:underline" v-html="t('photoForm.ethics', { href: localePath('/guidelines') })" />
        </label>
        <p v-if="errors.ethics" class="field-error -mt-8">{{ errors.ethics }}</p>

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
