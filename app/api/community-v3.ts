import type { Author, GearKind, GearRef, Paginated, PhotoSummary, SpeciesGroup, SpeciesRef } from './types'

// ── Challenges ──
export type ChallengePhase = 'upcoming' | 'open' | 'voting' | 'ended'

export interface ChallengeSummary {
  id: number
  slug: string
  title: string
  brief: string
  coverUrl: string
  /** CSS object-position for cropping the cover. */
  coverPosition?: string
  startsAt: string
  submitEndsAt: string
  voteEndsAt: string
  speciesGroup: SpeciesGroup | null
  phase: ChallengePhase
  entryCount: number
  participantCount: number
  /** Winners (ended) or latest entries, for card previews. */
  preview: { entryId: number; photoId: number; url: string | null }[]
}

export interface Challenge extends Omit<ChallengeSummary, 'preview'> {
  rules: string[]
  limits: { entries: number; votes: number }
  me: { entries: { entryId: number; photoId: number }[]; votes: number[] } | null
}

export interface ChallengeEntry {
  id: number
  createdAt: string
  photo: PhotoSummary
  /** Hidden (null) until the challenge ends. */
  voteCount: number | null
  /** 1–3 for the podium once ended. */
  rank: number | null
  votedByMe: boolean
  mine: boolean
}

// ── Field trips ──
export type TripDifficulty = 'EASY' | 'MODERATE' | 'HARD'
export type TripMemberStatus = 'GOING' | 'WAITLIST'

export interface TripSummary {
  id: number
  title: string
  /** Curated place of the meeting point. */
  place?: import('./places').PlaceRef | null
  description: string
  startsAt: string
  endsAt: string
  meetingPoint: string
  latitude: number
  longitude: number
  capacity: number
  difficulty: TripDifficulty
  gear: string
  language: 'zh-TW' | 'en'
  cancelled: boolean
  discussionId: number | null
  createdAt: string
  organizer: Author
  targetSpecies: SpeciesRef[]
  coverUrl: string | null
  goingCount: number
  waitlistCount: number
  photoCount: number
  myStatus: TripMemberStatus | null
  past: boolean
}

export interface Trip extends TripSummary {
  members: Author[]
  waitlist: Author[]
  album: PhotoSummary[]
  /** Participants' field journals from the trip. */
  outings?: import('./outings').OutingSummary[]
}

export interface TripInput {
  title: string
  description: string
  startsAt: string
  endsAt: string
  meetingPoint: string
  latitude: number
  longitude: number
  capacity: number
  difficulty: TripDifficulty
  targetSpeciesIds: number[]
  gear: string
}

// ── Critiques ──
export const CRITIQUE_ASPECTS = ['composition', 'light', 'focus', 'moment'] as const
export type CritiqueAspect = (typeof CRITIQUE_ASPECTS)[number]
export type CritiqueScores = Record<CritiqueAspect, number>

export interface Critique extends CritiqueScores {
  id: number
  comment: string
  createdAt: string
  updatedAt: string
  author: Author
  mine: boolean
}

export interface CritiqueList {
  count: number
  averages: Record<CritiqueAspect, number | null>
  items: Critique[]
}

// ── Scouting & gear ──
export interface AreaReport {
  center: { latitude: number; longitude: number }
  radiusKm: number
  photoCount: number
  photographerCount: number
  speciesCount: number
  species: { species: SpeciesRef; count: number; months: number[]; lastSeen: string | null }[]
  months: number[]
  solarHours: number[]
  /** slug is set when the lens is in the gear catalogue. */
  lenses: { name: string; slug: string | null; count: number }[]
  photos: PhotoSummary[]
  /** Curated place containing the point, if any. */
  place?: import('./places').PlaceRef | null
}

/** Gear catalogue item with how many photos were taken with it. */
export interface GearListItem extends GearRef {
  name: string
  photoCount: number
}
export interface GearListQuery {
  type?: GearKind
  /** Only items used in at least one photo. */
  used?: 1
  q?: string
  sort?: 'popular' | 'name'
  page?: number
  pageSize?: number
}

export interface PhotoStats {
  photoCount: number
  speciesCount: number
  firstObservationAt: string | null
  /** slug is set when the item is in the gear catalogue. */
  cameras: { name: string; slug: string | null; count: number }[]
  lenses: { name: string; slug: string | null; count: number }[]
  focalBuckets: { key: 'wide' | 'mid' | 'tele' | 'super' | 'extreme'; count: number }[]
  medianFocalLength: number | null
  solarHours: number[]
  months: number[]
}

export type Http = <T>(path: string, opts?: { method?: string; body?: unknown; query?: Record<string, unknown> }) => Promise<T>

export const createCommunityV3Api = (http: Http) => ({
  challengeApi: {
    list: () => http<ChallengeSummary[]>('/challenges'),
    get: (slug: string) => http<Challenge>(`/challenges/${encodeURIComponent(slug)}`),
    entries: (slug: string, query: { page?: number; sort?: 'recent' | 'top'; pageSize?: number } = {}) =>
      http<Paginated<ChallengeEntry>>(`/challenges/${encodeURIComponent(slug)}/entries`, { query }),
    enter: (slug: string, photoId: number) => http<{ id: number }>(`/challenges/${encodeURIComponent(slug)}/entries`, { method: 'POST', body: { photoId } }),
    withdraw: (slug: string, entryId: number) => http<undefined>(`/challenges/${encodeURIComponent(slug)}/entries/${entryId}`, { method: 'DELETE' }),
    vote: (slug: string, entryId: number) => http<{ voted: boolean; votesLeft: number }>(`/challenges/${encodeURIComponent(slug)}/entries/${entryId}/vote`, { method: 'PUT' }),
    unvote: (slug: string, entryId: number) => http<{ voted: boolean; votesLeft: number }>(`/challenges/${encodeURIComponent(slug)}/entries/${entryId}/vote`, { method: 'DELETE' })
  },
  tripApi: {
    list: (query: { when?: 'upcoming' | 'past' | 'mine'; page?: number; pageSize?: number } = {}) => http<Paginated<TripSummary>>('/trips', { query }),
    get: (id: number) => http<Trip>(`/trips/${id}`),
    create: (body: TripInput) => http<{ id: number }>('/trips', { method: 'POST', body }),
    update: (id: number, body: Partial<TripInput>) => http<{ id: number }>(`/trips/${id}`, { method: 'PATCH', body }),
    cancel: (id: number) => http<undefined>(`/trips/${id}/cancel`, { method: 'POST' }),
    join: (id: number) => http<{ status: TripMemberStatus }>(`/trips/${id}/join`, { method: 'PUT' }),
    leave: (id: number) => http<undefined>(`/trips/${id}/join`, { method: 'DELETE' }),
    attachable: () => http<{ id: number; title: string; startsAt: string }[]>('/trips/me/attachable')
  },
  critiqueApi: {
    list: (photoId: number) => http<CritiqueList>(`/photos/${photoId}/critiques`),
    save: (photoId: number, body: CritiqueScores & { comment: string }) => http<{ id: number }>(`/photos/${photoId}/critiques`, { method: 'PUT', body }),
    remove: (photoId: number) => http<undefined>(`/photos/${photoId}/critiques`, { method: 'DELETE' })
  },
  scoutingApi: {
    area: (lat: number, lng: number, radiusKm = 15) => http<AreaReport>('/scouting/area', { query: { lat, lng, radiusKm } })
  },
  gearApi: {
    list: (query: GearListQuery = {}) => http<Paginated<GearListItem>>('/gear', { query: { ...query } }),
    get: (slug: string) => http<GearListItem>(`/gear/${encodeURIComponent(slug)}`)
  },
  statsApi: {
    photographer: (userId: number) => http<PhotoStats>(`/users/${userId}/photo-stats`)
  }
})
