import type { Delta, Exif, LocationPrecision, OutingDetail, OutingDraft, OutingInput, SpeciesRef } from '~/api'
import type { PickedLocation } from '~/components/map/LocationPicker.vue'
import type { PlaceOption } from '~/components/place/PlacePicker.vue'

/** A photo in the batch upload (local file or an upload resumed from a draft). */
export interface EditorPhoto {
  key: string
  preview: string
  imageId: number | null
  status: 'pending' | 'uploading' | 'done' | 'error'
  takenAt: Date | null
  lat: number | null
  lng: number | null
  exif: Exif | null
}

export interface EditorObservation {
  key: string
  photoKeys: string[]
  species: SpeciesRef | null
  title: string
  /** Fallbacks for photos without metadata (drafts resumed from the server). */
  takenAt: Date | null
  lat: number | null
  lng: number | null
  exif: Exif | null
}

export interface ChecklistRow {
  species: SpeciesRef
  count: number | null
  heardOnly: boolean
  note: string
}

export interface EditorOuting {
  key: string
  outingId: number | null
  title: string
  location: PickedLocation
  place: PlaceOption | null
  precision: LocationPrecision
  startedAt: Date
  endedAt: Date
  observations: EditorObservation[]
  /** Photo keys not assigned to an observation. */
  tray: string[]
  checklist: ChecklistRow[]
  notes: Delta | null
}

let seq = 0
export const newKey = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`

/** First photo with a value, else the observation's own. */
const firstOf = <K extends 'takenAt' | 'lat' | 'lng' | 'exif'>(o: EditorObservation, photos: Record<string, EditorPhoto>, k: K) => {
  for (const pk of o.photoKeys) {
    const v = photos[pk]?.[k]
    if (v !== null && v !== undefined) return v as EditorPhoto[K]
  }
  return o[k] as EditorPhoto[K]
}

/** The server-side draft for an outing (only uploaded photos are included). */
export const toDraft = (o: EditorOuting, photos: Record<string, EditorPhoto>): OutingDraft => ({
  observations: o.observations
    .map((ob) => {
      const takenAt = firstOf(ob, photos, 'takenAt')
      const lat = firstOf(ob, photos, 'lat')
      const lng = firstOf(ob, photos, 'lng')
      return {
        key: ob.key,
        imageIds: ob.photoKeys.flatMap((k) => (photos[k]?.imageId ? [photos[k]!.imageId!] : [])),
        speciesId: ob.species?.id ?? null,
        title: ob.title.trim(),
        takenAt: takenAt ? takenAt.toISOString() : null,
        latitude: lat !== null && lng !== null ? lat : null,
        longitude: lat !== null && lng !== null ? lng : null,
        exif: firstOf(ob, photos, 'exif')
      }
    })
    .filter((ob) => ob.imageIds.length),
  tray: o.tray.flatMap((k) => (photos[k]?.imageId ? [photos[k]!.imageId!] : []))
})

export const toInput = (o: EditorOuting, photos: Record<string, EditorPhoto>, withDraft: boolean): OutingInput => ({
  title: o.title.trim(),
  locationName: o.location.name.trim(),
  latitude: o.location.lat!,
  longitude: o.location.lng!,
  locationPrecision: o.precision,
  placeId: o.place?.id ?? null,
  startedAt: o.startedAt.toISOString(),
  endedAt: o.endedAt.toISOString(),
  notes: o.notes,
  species: o.checklist.map((c) => ({ speciesId: c.species.id, count: c.count, heardOnly: c.heardOnly, note: c.note.trim() || null })),
  ...(withDraft && { draft: toDraft(o, photos) })
})

/** Rebuilds the editor state of a saved outing (draft or published). */
export const fromDetail = (d: OutingDetail): { outing: EditorOuting; photos: Record<string, EditorPhoto> } => {
  const photos: Record<string, EditorPhoto> = {}
  for (const img of d.draftImages ?? []) {
    photos[`img-${img.id}`] = { key: `img-${img.id}`, preview: img.url, imageId: img.id, status: 'done', takenAt: null, lat: null, lng: null, exif: null }
  }
  const speciesById = new Map([...d.species.map((s) => [s.species.id, s.species] as const), ...(d.draftSpecies ?? []).map((s) => [s.id, s] as const)])
  const observations: EditorObservation[] = (d.draft?.observations ?? []).map((ob) => ({
    key: ob.key,
    photoKeys: ob.imageIds.map((id) => `img-${id}`).filter((k) => photos[k]),
    species: ob.speciesId ? (speciesById.get(ob.speciesId) ?? null) : null,
    title: ob.title,
    takenAt: ob.takenAt ? new Date(ob.takenAt) : null,
    lat: ob.latitude,
    lng: ob.longitude,
    exif: ob.exif
  }))
  return {
    photos,
    outing: {
      key: `outing-${d.id}`,
      outingId: d.id,
      title: d.title,
      location: { name: d.locationName, lat: d.latitude, lng: d.longitude },
      place: d.place ? { id: d.place.id, slug: d.place.slug, name: d.place.name } : null,
      precision: d.locationPrecision,
      startedAt: new Date(d.startedAt),
      endedAt: new Date(d.endedAt),
      observations,
      tray: (d.draft?.tray ?? []).map((id) => `img-${id}`).filter((k) => photos[k]),
      checklist: d.species.map((s) => ({ species: s.species, count: s.count, heardOnly: s.heardOnly, note: s.note ?? '' })),
      notes: d.notes
    }
  }
}

/** Limits enforced by the API. */
export const LIMITS = { photosPerObservation: 10, observations: 100, tray: 500 }

/** Problems that block publishing, as i18n keys with params. */
export const publishIssues = (o: EditorOuting, photos: Record<string, EditorPhoto>) => {
  const issues: { key: string; params?: Record<string, unknown> }[] = []
  if ([...o.title.trim()].length < 2) issues.push({ key: 'outingEditor.issues.title' })
  if (o.location.lat === null || o.location.lng === null || !o.location.name.trim()) issues.push({ key: 'outingEditor.issues.location' })
  if (o.observations.some((ob) => ob.photoKeys.some((k) => photos[k]?.status !== 'done'))) issues.push({ key: 'outingEditor.issues.uploading' })
  if (o.observations.length > LIMITS.observations) issues.push({ key: 'outingEditor.issues.tooManyObservations', params: { max: LIMITS.observations } })
  if (o.tray.length > LIMITS.tray) issues.push({ key: 'outingEditor.issues.trayFull', params: { max: LIMITS.tray } })
  o.observations.forEach((ob, i) => {
    if (!ob.species && [...ob.title.trim()].length < 2) issues.push({ key: 'outingEditor.issues.observation', params: { n: i + 1 } })
    if (ob.photoKeys.length > LIMITS.photosPerObservation) issues.push({ key: 'outingEditor.issues.tooManyPhotos', params: { n: i + 1, max: LIMITS.photosPerObservation } })
  })
  return issues
}
