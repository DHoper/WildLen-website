import type { Author, Delta, Exif, ImageRef, LocationPrecision, Paginated, PhotoSummary, SpeciesRef } from './types'
import type { AreaKey, PlaceRef } from './places'

export type OutingStatus = 'DRAFT' | 'PUBLISHED'

export interface OutingWeather {
  temperatureMin: number | null
  temperatureMax: number | null
  cloudCover: number | null
  windSpeed: number | null
  precipitation: number | null
  source: 'open-meteo'
  fetchedAt: string
}

interface OutingBase {
  id: number
  title: string
  locationName: string
  /** null when the author hid the location; blurred when APPROX (for other viewers). */
  latitude: number | null
  longitude: number | null
  locationPrecision: LocationPrecision
  area: AreaKey
  startedAt: string
  endedAt: string
  timezone: string
  distanceKm: number | null
  weather: OutingWeather | null
  status: OutingStatus
  language: string
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  author: Author
  place: PlaceRef | null
  trip: { id: number; title: string; startsAt: string } | null
}

export interface OutingSummary extends OutingBase {
  cover: { url: string; width: number | null; height: number | null } | null
  observationCount: number
  speciesCount: number
}

export interface ChecklistEntry {
  speciesId: number
  count: number | null
  note: string | null
  heardOnly: boolean
}

/** One observation being assembled in the batch upload. */
export interface ObservationDraft {
  key: string
  imageIds: number[]
  speciesId: number | null
  title: string
  description?: string
  takenAt: string | null
  latitude: number | null
  longitude: number | null
  exif: Exif | null
  captive?: boolean
  critiqueRequested?: boolean
}
export interface OutingDraft {
  observations: ObservationDraft[]
  /** Uploads not assigned to an observation yet. */
  tray: number[]
}

export interface OutingDetail extends OutingBase {
  notes: Delta | null
  species: { species: SpeciesRef; count: number | null; note: string | null; heardOnly: boolean; photoCount: number }[]
  observations: PhotoSummary[]
  /** Author only, while DRAFT. */
  draft?: OutingDraft | null
  draftImages?: ImageRef[]
  draftSpecies?: SpeciesRef[]
}

export interface OutingInput {
  title: string
  locationName: string
  latitude: number
  longitude: number
  locationPrecision?: LocationPrecision
  placeId?: number | null
  startedAt: string
  endedAt: string
  notes?: Delta | null
  distanceKm?: number | null
  tripId?: number | null
  species?: ChecklistEntry[]
  draft?: OutingDraft | null
}

type Http = <T>(path: string, opts?: { method?: string; body?: unknown; query?: Record<string, unknown> }) => Promise<T>

export const createOutingApi = (http: Http) => ({
  outingApi: {
    list: (query: { authorId?: number; placeId?: number; tripId?: number; page?: number; pageSize?: number } = {}) => http<Paginated<OutingSummary>>('/outings', { query }),
    drafts: () => http<(OutingBase & { observationCount: number })[]>('/outings/drafts'),
    get: (id: number) => http<OutingDetail>(`/outings/${id}`),
    create: (body: OutingInput) => http<{ id: number }>('/outings', { method: 'POST', body }),
    update: (id: number, body: Partial<OutingInput>) => http<{ id: number }>(`/outings/${id}`, { method: 'PATCH', body }),
    publish: (id: number) => http<{ id: number; observationIds: number[] }>(`/outings/${id}/publish`, { method: 'POST' }),
    remove: (id: number) => http<undefined>(`/outings/${id}`, { method: 'DELETE' })
  }
})
