import type { Author, PhotoSummary, SpeciesRef } from './types'
import type { TripSummary } from './community-v3'

/** Regional clusters for seasonal statistics (seasons differ by hemisphere). */
export type AreaKey = 'taiwan' | 'japan' | 'east-africa' | 'europe' | 'north-america' | 'oceania' | 'other'
export const AREA_KEYS: AreaKey[] = ['taiwan', 'japan', 'east-africa', 'europe', 'north-america', 'oceania']
export type PlaceKind = 'PROTECTED_AREA' | 'WETLAND' | 'FOREST' | 'COAST' | 'MOUNTAIN' | 'URBAN_PARK' | 'OTHER'
export type PlaceStatus = 'CURATED' | 'PROPOSED'

export interface PlaceRef {
  id: number
  slug: string
  name: string
  kind: PlaceKind
  area: AreaKey
  countryCode: string
  status: PlaceStatus
}

export interface PlaceCover {
  url: string
  photoId: number | null
  /** Photographer (source observer for imported records). */
  credit: string | null
  license: string | null
  sourceName: string | null
}

export interface PlaceSummary extends PlaceRef {
  region: string | null
  latitude: number
  longitude: number
  radiusM: number
  timezone: string
  cover: PlaceCover | null
  stats: { observationCount: number; speciesCount: number; lastObservedAt: string | null }
  distanceKm?: number
}

export interface PlaceSpeciesRow {
  species: SpeciesRef
  total: number
  /** Records per local month (Jan…Dec). */
  months: number[]
  /** Records per local hour (0…23). */
  hours: number[]
}

export interface PlaceDetail extends Omit<PlaceSummary, 'stats'> {
  description: string | null
  access: { transport: string; hours?: string } | null
  guidelines: string[]
  proposedBy: Author | null
  stats: { observationCount: number; speciesCount: number; photographerCount: number; firstObservedAt: string | null; lastObservedAt: string | null }
  months: number[]
  hours: number[]
  species: PlaceSpeciesRow[]
  photos: PhotoSummary[]
  photographers: { author: Author; count: number }[]
  sources: { name: string; observationCount: number; observerCount: number }[]
  focalLengths: { mm: number; count: number }[]
  lenses: { name: string; slug: string | null; count: number }[]
  trips: { upcoming: TripSummary[]; past: TripSummary[] }
  discussions: { id: number; title: string; replyCount: number; lastActivityAt: string }[]
  /** Recent field journals with a public location here. */
  outings: import('./outings').OutingSummary[]
  nearby: (PlaceSummary & { distanceKm: number })[]
}

export type PlaceMatch = PlaceRef & { latitude: number; longitude: number; radiusM: number; distanceKm: number }

export interface PlaceProposal {
  name: { 'zh-TW'?: string; en?: string }
  kind: PlaceKind
  countryCode: string
  latitude: number
  longitude: number
  radiusM: number
  description?: { 'zh-TW'?: string; en?: string }
}

type Http = <T>(path: string, opts?: { method?: string; body?: unknown; query?: Record<string, unknown> }) => Promise<T>

export const createPlaceApi = (http: Http) => ({
  placeApi: {
    list: (query: { area?: AreaKey; kind?: PlaceKind; q?: string; lat?: number; lng?: number; mine?: 1; limit?: number } = {}) => http<PlaceSummary[]>('/places', { query }),
    areas: () => http<{ key: AreaKey; places: number; observations: number }[]>('/places/areas'),
    match: (lat: number, lng: number) => http<{ inside: PlaceMatch[]; nearby: PlaceMatch[] }>('/places/match', { query: { lat, lng } }),
    get: (slug: string) => http<PlaceDetail>(`/places/${encodeURIComponent(slug)}`),
    propose: (body: PlaceProposal) => http<PlaceRef>('/places', { method: 'POST', body })
  }
})
