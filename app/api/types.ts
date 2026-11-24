/** Payload types mirroring WildLen-backend v2. */

export type Role = 'USER' | 'ADMIN'
export type Locale = 'zh-TW' | 'en'

export interface Author {
  id: number
  username: string
  avatarIndex: number
  /** An uploaded photo; when null the drawn avatar (avatarIndex) is used. */
  avatarUrl?: string | null
  role: Role
  /** System account (e.g. the iNaturalist import). */
  system?: boolean
}

export interface CurrentUser extends Author {
  email: string
  bio: string | null
  interests: string[]
  /** Area the member is based in. */
  homeArea?: HomeArea | null
  /** Species groups the member specialises in (at most 4). */
  specialties?: SpeciesGroup[]
  createdAt: string
  /** Optional until every backend is on the launch contract. */
  emailVerified?: boolean
  locale?: Locale
  /** From /auth/me only. */
  hasPassword?: boolean
  googleLinked?: boolean
}

export interface AuthResponse {
  accessToken?: string
  refreshToken?: string
  expiresIn?: number
  /** Legacy single-token responses. */
  token?: string
  user: CurrentUser
  /** Google sign-in: true when a new account was just created. */
  created?: boolean
}

export type HomeArea = import('./places').AreaKey

export interface PublicProfile extends Author {
  bio: string | null
  interests: string[]
  homeArea?: HomeArea | null
  specialties?: SpeciesGroup[]
  createdAt: string
  stats: {
    photoCount: number
    postCount: number
    pollCount: number
    likesReceived: number
    speciesCount: number
    followerCount?: number
    followingCount?: number
    outingCount?: number
    identificationCount?: number
    articleCount?: number
  }
  followedByMe?: boolean
}

/** A member's identifications: how many, how many agree with the record now, and the latest. */
export interface UserIdentifications {
  total: number
  agreeing: number
  items: { id: number; createdAt: string; comment: string | null; species: SpeciesRef; agrees: boolean; photo: PhotoSummary }[]
}

/** A photographer in the member directory. */
export interface Member extends Author {
  bio: string | null
  homeArea: HomeArea | null
  specialties: SpeciesGroup[]
  createdAt: string
  stats: { photoCount: number; speciesCount: number; followerCount: number }
}

/** Places a member records at most. */
export interface UserPlace {
  place: import('./places').PlaceRef & { region: string | null }
  observationCount: number
  outingCount: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ListQuery {
  page?: number
  pageSize?: number
  q?: string
  tag?: string
  authorId?: number
  sort?: 'latest' | 'popular'
}

export interface DeltaOp {
  insert?: string | Record<string, unknown>
  attributes?: Record<string, unknown>
}
export interface Delta {
  ops: DeltaOp[]
}

export interface Engagement {
  likeCount: number
  commentCount: number
  viewCount: number
}

export interface ImageRef {
  id: number
  url: string
  width: number | null
  height: number | null
}

export interface ArticleSummary extends Engagement {
  id: number
  title: string
  subtitle: string
  coverImageUrl: string
  tags: string[]
  publishedAt: string | null
  createdAt: string
  locale?: Locale
}
export interface ArticleTranslation {
  id: number
  locale: Locale
  title: string
}
export interface Article extends ArticleSummary {
  content: Delta
  author: Author | null
  likedByMe: boolean
  bookmarkedByMe?: boolean
  /** Other-language versions of this article. */
  translations?: ArticleTranslation[]
}

export type LocationPrecision = 'EXACT' | 'APPROX' | 'HIDDEN'
/** Data quality grade: CONFIRMED = community agrees on the species. */
export type Quality = 'CASUAL' | 'NEEDS_ID' | 'CONFIRMED'

export interface Exif {
  camera?: string
  lens?: string
  focalLength?: string
  aperture?: string
  shutterSpeed?: string
  iso?: number
}

/** Catalogue item linked from a photo's EXIF. */
export type GearKind = 'CAMERA' | 'LENS' | 'TELECONVERTER'
export interface GearRef {
  id: number
  slug: string
  type: GearKind
  brand: string
  model: string
}
export type PhotoLicense = 'ALL_RIGHTS_RESERVED' | 'CC0' | 'CC_BY' | 'CC_BY_NC'

export interface PhotoSummary extends Engagement {
  id: number
  title: string
  locationName: string
  /** null when the author hid the location; fuzzed to ~10km when APPROX (for other viewers). */
  latitude: number | null
  longitude: number | null
  locationPrecision: LocationPrecision
  takenAt: string | null
  species: SpeciesRef | null
  quality?: Quality
  identificationCount?: number
  critiqueRequested?: boolean
  critiqueCount?: number
  /** Captive / zoo animal: not a wild record. */
  captive?: boolean
  license?: PhotoLicense
  /** Imported records: source, original observer, link to the original. */
  sourceName?: string | null
  sourceAuthor?: string | null
  sourceUrl?: string | null
  createdAt: string
  author: Author
  cover: ImageRef | null
}
export interface Photo extends Omit<PhotoSummary, 'cover'> {
  description: string
  edited: boolean
  updatedAt: string
  images: ImageRef[]
  exif: Exif | null
  likedByMe: boolean
  bookmarkedByMe?: boolean
  trip?: { id: number; title: string; startsAt: string } | null
  camera?: GearRef | null
  lens?: GearRef | null
  /** The place it was recorded at (null when the record may not be tied to a place publicly). */
  place?: import('./places').PlaceRef | null
  sourceLicense?: string | null
  /** The field journal it was recorded on (when it may be shown). */
  outing?: { id: number; title: string } | null
}

export interface Identification {
  id: number
  species: SpeciesRef
  author: Author
  comment: string | null
  /** Agrees with the photo's current species. */
  agrees: boolean
  createdAt: string
}
export interface MapPhoto {
  id: number
  title: string
  locationName: string
  latitude: number
  longitude: number
  locationPrecision: LocationPrecision
  speciesId: number | null
  /** UTC capture time; used for the light-phase filter. */
  takenAt: string | null
  coverUrl: string | null
}

// ── Species / field guide ──
export type SpeciesGroup = 'BIRD' | 'MAMMAL' | 'REPTILE' | 'AMPHIBIAN' | 'FISH' | 'INSECT' | 'OTHER'
export type ConservationStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR'

export interface SpeciesRef {
  id: number
  commonName: string
  scientificName: string
  group: SpeciesGroup
  status: ConservationStatus
  sensitive: boolean
}
/** A taxonomic rank: scientific name and its name in the UI language. */
export interface TaxonRank {
  scientificName: string
  name: string
}
export interface SpeciesSummary extends SpeciesRef {
  englishName: string | null
  coverUrl: string | null
  photoCount: number
  description?: string | null
  descriptionEn?: string | null
  family?: TaxonRank | null
}
export interface SpeciesFamily {
  family: TaxonRank
  order: TaxonRank | null
  speciesCount: number
}
/** Where a species was recorded: points, or for sensitive species only coarse grid cells. */
export type SpeciesDistribution =
  | { mode: 'points'; points: { latitude: number; longitude: number; count: number }[] }
  | { mode: 'grid'; cellDeg: number; cells: { latitude: number; longitude: number; count: number }[] }

export interface SpeciesDetail extends SpeciesSummary {
  description: string | null
  taxonomy?: { order: TaxonRank | null; family: TaxonRank | null }
  /** Field marks, in the UI language. */
  identification?: string | null
  /** Look-alikes, in the order set by the editors. */
  similar?: (SpeciesSummary & { identification: string | null })[]
  /** Computed from the records (wild; places and hours only from records that may be tied to a place). */
  guide?: {
    focalLengths: { mm: number; count: number }[]
    /** 24 local solar hours. */
    hours: number[]
    places: { place: import('./places').PlaceRef & { region: string | null }; count: number }[]
  }
  related?: {
    articles: ArticleSummary[]
    outings: import('./outings').OutingSummary[]
  }
  stats: {
    photoCount: number
    observerCount: number
    monthly: number[]
    /** Seasons differ by hemisphere: months per area, most records first. */
    monthlyByArea?: { area: import('./places').AreaKey; months: number[]; total: number }[]
    firstSeenAt: string | null
    lastSeenAt: string | null
  }
}
export interface LifeListEntry {
  species: Omit<SpeciesRef, 'sensitive'>
  photoCount: number
  firstPhotoAt: string
  coverUrl: string | null
  /** Years with at least one record of the species, newest first. */
  years: number[]
}
export interface LifeList {
  items: LifeListEntry[]
  /** Species recorded per year. */
  byYear: { year: number; species: number }[]
  /** Species per group. */
  byGroup: { group: SpeciesGroup; species: number }[]
}

// ── Notifications ──
export interface AppNotification {
  id: number
  type: 'LIKE' | 'COMMENT' | 'FOLLOW' | 'IDENTIFICATION' | 'ANSWER_ACCEPTED' | 'CRITIQUE' | 'TRIP_JOINED' | 'TRIP_CONFIRMED'
  readAt: string | null
  createdAt: string
  actor: Author
  target: { type: 'photo' | 'community' | 'article' | 'trip'; id: number; title: string } | null
  comment: { id: number; excerpt: string } | null
}

// ── Forum ──
export interface ForumCategory {
  key: string
  name: string
  description: string
  color: string
  icon: string
  adminOnly: boolean
  postCount: number
  latestPostAt: string | null
}
export type ForumCategoryRef = Pick<ForumCategory, 'key' | 'name' | 'color' | 'icon'>
export type PostType = 'DISCUSSION' | 'QUESTION'
export type ForumSort = 'activity' | 'latest' | 'popular'
export type ForumFilter = 'unanswered' | 'solved' | 'unsolved'

export interface Contributor {
  user: Author
  postCount: number
  replyCount: number
  acceptedCount: number
  score: number
}

export interface CommunityPostSummary extends Engagement {
  id: number
  title: string
  excerpt: string
  tags: string[]
  edited: boolean
  createdAt: string
  updatedAt: string
  author: Author
  coverUrl: string | null
  category?: ForumCategoryRef
  type?: PostType
  pinned?: boolean
  locked?: boolean
  solved?: boolean
  lastActivityAt?: string
  lastReplier?: Author | null
  participants?: Author[]
  replyCount?: number
}
export interface CommunityPost extends CommunityPostSummary {
  content: Delta
  likedByMe: boolean
  bookmarkedByMe?: boolean
  acceptedCommentId?: number | null
}

export type ReportTargetType = 'photo' | 'community' | 'comment' | 'user' | 'poll'
export type ReportReason = 'SPAM' | 'HARASSMENT' | 'INAPPROPRIATE' | 'WILDLIFE_HARM' | 'SENSITIVE_LOCATION' | 'COPYRIGHT' | 'OTHER'

export interface Poll {
  id: number
  title: string
  description: string | null
  endsAt: string
  createdAt: string
  author: Author
  isEnded: boolean
  ballotCount: number
  myOptionId: number | null
  showResults: boolean
  options: { id: number; text: string; ballotCount: number | null }[]
}
export type PollFilter = 'all' | 'active' | 'ended' | 'mine' | 'voted'

export interface Comment {
  id: number
  content: string
  createdAt: string
  updatedAt: string
  author: Author
  parentId?: number | null
  edited?: boolean
  likeCount?: number
  likedByMe?: boolean
  /** The commenter is the author of the post (OP badge). */
  isAuthor?: boolean
  replies?: Comment[]
  replyCount?: number
}

export type LocalizedText = Record<Locale, string>

/** Tag catalogue. Launch contract: keys + bilingual labels. Legacy: plain Chinese strings. */
export interface TagGroup {
  key: string
  label: string | LocalizedText
  color: string
  tags: (string | { key: string; label: LocalizedText })[]
}

export type ContentKind = 'articles' | 'photos' | 'community-posts'
