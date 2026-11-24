<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { ArrowLeftIcon, MinusIcon, PlusIcon, ShieldCheckIcon, SunIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { DIFFICULTY_STYLE } from '~/utils/trip'
import { ApiError, type SpeciesRef, type TripDifficulty } from '~/api'
import LocationPicker, { type PickedLocation } from '~/components/map/LocationPicker.vue'
import SpeciesPicker from '~/components/species/SpeciesPicker.vue'
import LightPlanner from '~/components/light/LightPlanner.vue'
import { zonedToUtc, zoneAt } from '~/utils/light'
import { reverseGeocode } from '~/components/map/maplibre'

definePageMeta({ middleware: 'auth' })

const { t, locale } = useI18n()
const ui = useUiStore()
const qc = useQueryClient()
const localePath = useLocalePath()
const { tripApi } = useApi()
const { speciesName } = useFormat()

// Coming from the explore map's scouting report: start at that spot.
const route = useRoute()
const qLat = Number(route.query.lat)
const qLng = Number(route.query.lng)
const prefilled = Number.isFinite(qLat) && Number.isFinite(qLng) && route.query.lat !== undefined
const place = ref<PickedLocation>({ name: '', lat: prefilled ? qLat : null, lng: prefilled ? qLng : null })
onMounted(async () => {
  if (!prefilled) return
  const name = await reverseGeocode(qLat, qLng, locale.value).catch(() => null)
  if (name && !place.value.name) place.value = { ...place.value, name }
})
const form = reactive({
  title: '',
  description: '',
  date: '',
  start: '06:00',
  end: '10:00',
  capacity: 8,
  difficulty: 'EASY' as TripDifficulty,
  gear: ''
})
const targets = ref<SpeciesRef[]>([])
const picker = ref<SpeciesRef | null>(null)
watch(picker, (s) => {
  if (s && !targets.value.some((x) => x.id === s.id) && targets.value.length < 10) targets.value.push(s)
  picker.value = null
})

const zone = computed(() =>
  place.value.lat !== null && place.value.lng !== null ? zoneAt(place.value.lat, place.value.lng, form.date ? new Date(`${form.date}T12:00:00Z`) : new Date()) : null
)
/** Location-local wall time → UTC ISO string, using the meeting point's approximate offset. */
const toIso = (date: string, time: string) => zonedToUtc(date, time, zone.value?.timeZone ?? 'UTC').toISOString()

const errors = ref<Record<string, string>>({})
const saving = ref(false)
const validate = () => {
  const e: Record<string, string> = {}
  if ([...form.title.trim()].length < 4) e.title = t('trip.form.errors.title')
  if ([...form.description.trim()].length < 10) e.description = t('trip.form.errors.description')
  if (place.value.lat === null || !place.value.name.trim()) e.place = t('trip.form.errors.place')
  if (!form.date) e.date = t('trip.form.errors.date')
  else if (form.end <= form.start) e.date = t('trip.form.errors.time')
  else if (Date.parse(toIso(form.date, form.start)) < Date.now()) e.date = t('trip.form.errors.past')
  errors.value = e
  return !Object.keys(e).length
}

const submit = async () => {
  if (!validate()) return
  saving.value = true
  try {
    const { id } = await tripApi.create({
      title: form.title.trim(),
      description: form.description.trim(),
      startsAt: toIso(form.date, form.start),
      endsAt: toIso(form.date, form.end),
      meetingPoint: place.value.name.trim(),
      latitude: place.value.lat!,
      longitude: place.value.lng!,
      capacity: form.capacity,
      difficulty: form.difficulty,
      targetSpeciesIds: targets.value.map((s) => s.id),
      gear: form.gear.trim()
    })
    qc.invalidateQueries({ queryKey: ['trips'] })
    ui.toast(t('trip.form.created'))
    navigateTo(localePath(`/trips/${id}`))
  } catch (err) {
    if (err instanceof ApiError && err.status === 422) ui.toastError(err)
    else ui.toastError(err)
  } finally {
    saving.value = false
  }
}
const today = new Date().toISOString().slice(0, 10)

useHead({ title: () => t('trip.new') })
</script>

<template>
  <div>
    <div class="container-page max-w-6xl pt-6 pb-16 sm:pt-8">
      <NuxtLinkLocale to="/trips" class="inline-flex items-center gap-1.5 py-1 text-sm text-muted transition-colors hover:text-ink">
        <ArrowLeftIcon class="size-4" />{{ t('trip.title') }}
      </NuxtLinkLocale>
      <header class="mt-4 max-w-2xl">
        <p class="eyebrow">{{ t('trip.eyebrow') }}</p>
        <h1 class="mt-2 text-3xl font-black sm:text-4xl">{{ t('trip.new') }}</h1>
        <p class="mt-2 leading-relaxed text-ink-soft">{{ t('trip.form.intro') }}</p>
      </header>

      <form class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]" novalidate @submit.prevent="submit">
        <div class="min-w-0 space-y-5">
          <!-- 1 · Basics -->
          <section class="rounded-[var(--radius-card)] border border-line/80 bg-white p-5 sm:p-7">
            <header class="flex gap-3.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-forest-800 font-serif text-sm font-bold text-paper">1</span>
              <div>
                <h2 class="font-sans text-lg font-semibold tracking-normal">{{ t('trip.form.sections.basics') }}</h2>
                <p class="mt-0.5 text-sm text-muted">{{ t('trip.form.sections.basicsHint') }}</p>
              </div>
            </header>
            <div class="mt-6 space-y-5">
              <div>
                <label class="label" for="title">{{ t('trip.form.title') }}</label>
                <input id="title" v-model="form.title" class="input text-base" maxlength="80" :class="{ 'input-error': errors.title }" :placeholder="t('trip.form.titlePlaceholder')" />
                <div class="mt-1.5 flex justify-between gap-3 text-xs">
                  <p v-if="errors.title" class="text-rust-500">{{ errors.title }}</p><span v-else />
                  <span class="text-muted tabular-nums">{{ [...form.title].length }}/80</span>
                </div>
              </div>
              <div>
                <label class="label" for="description">{{ t('trip.form.description') }}</label>
                <textarea id="description" v-model="form.description" rows="6" maxlength="3000" class="input leading-relaxed" :class="{ 'input-error': errors.description }" :placeholder="t('trip.form.descriptionPlaceholder')" />
                <div class="mt-1.5 flex justify-between gap-3 text-xs">
                  <p v-if="errors.description" class="text-rust-500">{{ errors.description }}</p><span v-else />
                  <span class="text-muted tabular-nums">{{ [...form.description].length }}/3000</span>
                </div>
              </div>
            </div>
          </section>

          <!-- 2 · When & where -->
          <section class="rounded-[var(--radius-card)] border border-line/80 bg-white p-5 sm:p-7">
            <header class="flex gap-3.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-forest-800 font-serif text-sm font-bold text-paper">2</span>
              <div>
                <h2 class="font-sans text-lg font-semibold tracking-normal">{{ t('trip.form.sections.when') }}</h2>
                <p class="mt-0.5 text-sm text-muted">{{ t('trip.form.sections.whenHint') }}</p>
              </div>
            </header>
            <div class="mt-6 space-y-5">
              <div>
                <span class="label">{{ t('trip.form.meetingPoint') }}</span>
                <ClientOnly><LocationPicker v-model="place" :invalid="!!errors.place" /></ClientOnly>
                <p v-if="errors.place" class="field-error">{{ errors.place }}</p>
              </div>
              <div class="grid gap-4 sm:grid-cols-[1.4fr_1fr_1fr]">
                <div>
                  <label class="label" for="date">{{ t('trip.form.date') }}</label>
                  <input id="date" v-model="form.date" type="date" :min="today" class="input" :class="{ 'input-error': errors.date }" />
                </div>
                <div>
                  <label class="label" for="start">{{ t('trip.form.start') }}</label>
                  <input id="start" v-model="form.start" type="time" class="input tabular-nums" />
                </div>
                <div>
                  <label class="label" for="end">{{ t('trip.form.end') }}</label>
                  <input id="end" v-model="form.end" type="time" class="input tabular-nums" />
                </div>
              </div>
              <p v-if="errors.date" class="field-error -mt-3">{{ errors.date }}</p>
              <p v-else-if="zone" class="-mt-3 text-xs text-muted">{{ t('trip.form.zoneHint', { zone: zone.label }) }}</p>
            </div>
          </section>

          <!-- 3 · Group settings -->
          <section class="rounded-[var(--radius-card)] border border-line/80 bg-white p-5 sm:p-7">
            <header class="flex gap-3.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-forest-800 font-serif text-sm font-bold text-paper">3</span>
              <div>
                <h2 class="font-sans text-lg font-semibold tracking-normal">{{ t('trip.form.sections.details') }}</h2>
                <p class="mt-0.5 text-sm text-muted">{{ t('trip.form.sections.detailsHint') }}</p>
              </div>
            </header>
            <div class="mt-6 space-y-6">
              <fieldset>
                <legend class="label">{{ t('trip.form.difficulty') }}</legend>
                <div class="grid gap-2 sm:grid-cols-3">
                  <label
                    v-for="d in (['EASY', 'MODERATE', 'HARD'] as const)"
                    :key="d"
                    class="relative cursor-pointer rounded-xl border px-4 py-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ochre-500"
                    :class="form.difficulty === d ? 'border-forest-600 bg-forest-100/40 ring-1 ring-forest-600' : 'border-line hover:border-forest-300'"
                  >
                    <input v-model="form.difficulty" type="radio" :value="d" class="sr-only" />
                    <span class="flex items-center gap-2 text-sm font-semibold"><span class="size-2 rounded-full" :class="DIFFICULTY_STYLE[d].dot" />{{ t(`trip.difficulty.${d}`) }}</span>
                    <span class="mt-1 block text-xs leading-snug text-muted">{{ t(`trip.difficultyHint.${d}`) }}</span>
                  </label>
                </div>
              </fieldset>
              <div>
                <label class="label" for="capacity">{{ t('trip.form.capacity') }}</label>
                <div class="inline-flex items-center rounded-xl border border-line bg-white">
                  <button type="button" class="grid size-11 place-items-center rounded-l-xl text-ink-soft transition hover:bg-paper-2 disabled:opacity-40" :disabled="form.capacity <= 2" :aria-label="'-1'" @click="form.capacity = Math.max(2, form.capacity - 1)"><MinusIcon class="size-4" /></button>
                  <input id="capacity" v-model.number="form.capacity" type="number" min="2" max="50" class="h-11 w-16 border-x border-line text-center text-base font-semibold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" class="grid size-11 place-items-center rounded-r-xl text-ink-soft transition hover:bg-paper-2 disabled:opacity-40" :disabled="form.capacity >= 50" :aria-label="'+1'" @click="form.capacity = Math.min(50, form.capacity + 1)"><PlusIcon class="size-4" /></button>
                </div>
              </div>
              <div>
                <span class="label">{{ t('trip.form.targets') }}</span>
                <SpeciesPicker v-model="picker" />
                <div v-if="targets.length" class="mt-2.5 flex flex-wrap gap-1.5">
                  <span v-for="s in targets" :key="s.id" class="inline-flex items-center gap-1 rounded-full bg-forest-100 py-1 pr-1.5 pl-3 text-sm text-forest-800">
                    {{ speciesName(s) }}
                    <button type="button" class="rounded-full p-0.5 hover:bg-forest-300/50" :aria-label="t('common.remove')" @click="targets = targets.filter((x) => x.id !== s.id)"><XMarkIcon class="size-3.5" /></button>
                  </span>
                </div>
              </div>
              <div>
                <label class="label" for="gear">{{ t('trip.gear') }}</label>
                <textarea id="gear" v-model="form.gear" rows="2" maxlength="500" class="input" :placeholder="t('trip.form.gearPlaceholder')" />
              </div>
            </div>
          </section>

          <div class="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <NuxtLinkLocale to="/trips" class="btn btn-ghost">{{ t('common.cancel') }}</NuxtLinkLocale>
            <button type="submit" class="btn btn-primary min-w-40 py-3" :disabled="saving">{{ saving ? t('common.saving') : t('trip.form.publish') }}</button>
          </div>
        </div>

        <aside class="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div class="rounded-[var(--radius-card)] border border-line/80 bg-white p-5 shadow-[var(--shadow-card)]">
            <p class="mb-4 flex items-center gap-2 text-sm font-semibold"><SunIcon class="size-5 text-ochre-500" />{{ t('trip.form.lightTitle') }}</p>
            <ClientOnly>
              <LightPlanner v-if="place.lat !== null && place.lng !== null" v-model:date="form.date" :lat="place.lat" :lng="place.lng" compact />
              <p v-else class="rounded-lg bg-paper/70 p-4 text-sm leading-relaxed text-ink-soft">{{ t('trip.form.lightPreview') }}</p>
            </ClientOnly>
          </div>
          <div class="flex gap-3 rounded-[var(--radius-card)] bg-ochre-100/60 p-4">
            <ShieldCheckIcon class="size-5 shrink-0 text-ochre-700" />
            <p class="text-xs leading-relaxed text-ochre-700">{{ t('trip.form.ethics') }}</p>
          </div>
        </aside>
      </form>
    </div>
  </div>
</template>
