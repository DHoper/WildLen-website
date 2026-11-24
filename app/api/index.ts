import type { Http } from './http'
import { createCommunityV3Api, type Http as V3Http } from './community-v3'
import { createPlaceApi } from './places'
import { createOutingApi } from './outings'
import type {
  AppNotification,
  Article,
  ArticleSummary,
  AuthResponse,
  Author,
  Comment,
  CommunityPost,
  CommunityPostSummary,
  ContentKind,
  Contributor,
  CurrentUser,
  Delta,
  Exif,
  ForumCategory,
  ForumFilter,
  ForumSort,
  Identification,
  ImageRef,
  LifeList,
  UserIdentifications,
  UserPlace,
  Member,
  SpeciesDistribution,
  SpeciesFamily,
  ListQuery,
  Locale,
  LocationPrecision,
  PhotoLicense,
  MapPhoto,
  Paginated,
  Photo,
  PhotoSummary,
  Poll,
  PollFilter,
  PostType,
  PublicProfile,
  Quality,
  ReportReason,
  ReportTargetType,
  SpeciesDetail,
  SpeciesGroup,
  SpeciesSummary,
  TagGroup
} from './types'

export * from './types'
export * from './places'
export * from './outings'
export * from './community-v3'
export { ApiError } from './http'

type Q = Record<string, string | number | boolean | undefined>

export interface PhotoInput {
  title: string
  description: string
  locationName: string
  latitude: number
  longitude: number
  imageIds: number[]
  speciesId?: number | null
  takenAt?: string | null
  exif?: Exif | null
  locationPrecision?: LocationPrecision
  critiqueRequested?: boolean
  tripId?: number | null
  placeId?: number | null
  captive?: boolean
  license?: PhotoLicense
}
export type PhotoQuery = ListQuery & { speciesId?: number; month?: number; quality?: Quality; language?: Locale; critique?: 1; lens?: string; camera?: string; gear?: string; place?: string; tripId?: number }

export interface CommunityPostInput {
  title: string
  content: Delta
  tags: string[]
  categoryKey: string
  type: PostType
}

export type ForumQuery = Omit<ListQuery, 'sort'> & { category?: string; type?: PostType; filter?: ForumFilter; sort?: ForumSort; language?: Locale }
export type CommentSort = 'oldest' | 'newest' | 'top'

export interface PollInput {
  title: string
  description?: string
  endsAt: string
  options: string[]
}

export interface RegisterInput {
  email: string
  password: string
  username: string
  avatarIndex: number
  interests: string[]
  locale?: Locale
}

/** All API endpoints, bound to one (per-request) HTTP client. */
export function createApi(http: Http) {
  const authApi = {
    login: (email: string, password: string) => http<AuthResponse>('/auth/login', { method: 'POST', body: { email, password } }),
    register: (body: RegisterInput) => http<AuthResponse>('/auth/register', { method: 'POST', body }),
    logout: (refreshToken: string) => http<undefined>('/auth/logout', { method: 'POST', body: { refreshToken } }),
    me: () => http<CurrentUser>('/auth/me'),
    emailAvailable: (email: string) => http<{ available: boolean }>('/auth/email-available', { query: { email } }),
    verifyEmail: (token: string) => http<undefined>('/auth/verify-email', { method: 'POST', body: { token } }),
    resendVerification: () => http<undefined>('/auth/resend-verification', { method: 'POST' }),
    forgotPassword: (email: string) => http<undefined>('/auth/forgot-password', { method: 'POST', body: { email } }),
    resetPassword: (token: string, password: string) => http<undefined>('/auth/reset-password', { method: 'POST', body: { token, password } }),
    google: (credential: string, locale?: Locale) => http<AuthResponse>('/auth/google', { method: 'POST', body: { credential, locale } }),
    linkGoogle: (credential: string) => http<undefined>('/auth/google/link', { method: 'POST', body: { credential } }),
    unlinkGoogle: () => http<undefined>('/auth/google/link', { method: 'DELETE' })
  }

  const userApi = {
    get: (id: number) => http<PublicProfile>(`/users/${id}`),
    /** Member directory: photographers with observations, by home area and specialty. */
    members: (query: { q?: string; area?: string; group?: SpeciesGroup; sort?: 'active' | 'species' | 'new'; page?: number; pageSize?: number } = {}) =>
      http<Paginated<Member>>('/users', { query }),
    lifeList: (id: number) => http<LifeList>(`/users/${id}/species`),
    identifications: (id: number) => http<UserIdentifications>(`/users/${id}/identifications`),
    places: (id: number) => http<UserPlace[]>(`/users/${id}/places`),
    trips: (id: number) => http<import('./community-v3').TripSummary[]>(`/users/${id}/trips`),
    followers: (id: number, page = 1) => http<Paginated<Author>>(`/users/${id}/followers`, { query: { page, pageSize: 30 } }),
    following: (id: number, page = 1) => http<Paginated<Author>>(`/users/${id}/following`, { query: { page, pageSize: 30 } }),
    follow: (id: number) => http<{ following: boolean; followerCount: number }>(`/users/${id}/follow`, { method: 'PUT' }),
    unfollow: (id: number) => http<{ following: boolean; followerCount: number }>(`/users/${id}/follow`, { method: 'DELETE' }),
    block: (id: number) => http<{ blocked: boolean }>(`/users/${id}/block`, { method: 'PUT' }),
    unblock: (id: number) => http<{ blocked: boolean }>(`/users/${id}/block`, { method: 'DELETE' }),
    blocks: () => http<Author[]>('/users/me/blocks'),
    updateMe: (body: Partial<Pick<CurrentUser, 'username' | 'avatarIndex' | 'avatarUrl' | 'bio' | 'interests' | 'locale' | 'homeArea' | 'specialties'>>) =>
      http<CurrentUser>('/users/me', { method: 'PATCH', body }),
    changePassword: (currentPassword: string, newPassword: string) =>
      http<undefined>('/users/me/password', { method: 'PUT', body: { currentPassword, newPassword } }),
    deleteMe: (confirm: { password?: string; confirmEmail?: string }) => http<undefined>('/users/me', { method: 'DELETE', body: confirm }),
    exportMe: () => http<unknown>('/users/me/export'),
    bookmarks: (type: 'photo' | 'community' | 'article', page = 1) =>
      http<Paginated<PhotoSummary | CommunityPostSummary | ArticleSummary>>('/users/me/bookmarks', { query: { type, page, pageSize: 24 } })
  }

  const feedApi = {
    list: (page = 1) => http<Paginated<PhotoSummary>>('/feed', { query: { page, pageSize: 12 } })
  }

  const articleApi = {
    list: (query: ListQuery & { locale?: Locale } = {}) => http<Paginated<ArticleSummary>>('/articles', { query: query as Q }),
    get: (id: number) => http<Article>(`/articles/${id}`)
  }

  const photoApi = {
    list: (query: PhotoQuery = {}) => http<Paginated<PhotoSummary>>('/photos', { query: query as Q }),
    map: (query: { speciesId?: number; month?: number } = {}) => http<MapPhoto[]>('/photos/map', { query }),
    get: (id: number) => http<Photo>(`/photos/${id}`),
    create: (body: PhotoInput) => http<{ id: number }>('/photos', { method: 'POST', body }),
    update: (id: number, body: Partial<PhotoInput>) => http<{ id: number }>(`/photos/${id}`, { method: 'PATCH', body }),
    remove: (id: number) => http<undefined>(`/photos/${id}`, { method: 'DELETE' }),
    identifications: (id: number) => http<Identification[]>(`/photos/${id}/identifications`),
    identify: (id: number, speciesId: number, comment?: string) =>
      http<Identification>(`/photos/${id}/identifications`, { method: 'POST', body: { speciesId, comment } }),
    withdrawIdentification: (id: number) => http<undefined>(`/photos/${id}/identifications/me`, { method: 'DELETE' })
  }

  const communityApi = {
    list: (query: ForumQuery = {}) => http<Paginated<CommunityPostSummary>>('/community-posts', { query: query as Q }),
    categories: () => http<ForumCategory[]>('/community/categories'),
    topContributors: (days = 7, limit = 5) => http<Contributor[]>('/community/top-contributors', { query: { days, limit } }),
    accept: (id: number, commentId: number) => http<CommunityPost>(`/community-posts/${id}/accept`, { method: 'POST', body: { commentId } }),
    unaccept: (id: number) => http<CommunityPost>(`/community-posts/${id}/accept`, { method: 'DELETE' }),
    moderate: (id: number, body: { pinned?: boolean; locked?: boolean }) =>
      http<CommunityPost>(`/community-posts/${id}/moderation`, { method: 'PATCH', body }),
    get: (id: number) => http<CommunityPost>(`/community-posts/${id}`),
    create: (body: CommunityPostInput) => http<{ id: number }>('/community-posts', { method: 'POST', body }),
    update: (id: number, body: Partial<CommunityPostInput>) => http<{ id: number }>(`/community-posts/${id}`, { method: 'PATCH', body }),
    remove: (id: number) => http<undefined>(`/community-posts/${id}`, { method: 'DELETE' })
  }

  const pollApi = {
    list: (query: { filter?: PollFilter; sort?: 'latest' | 'popular'; page?: number; pageSize?: number; authorId?: number } = {}) =>
      http<Paginated<Poll>>('/polls', { query }),
    get: (id: number) => http<Poll>(`/polls/${id}`),
    create: (body: PollInput) => http<{ id: number }>('/polls', { method: 'POST', body }),
    vote: (id: number, optionId: number) => http<Poll>(`/polls/${id}/ballots`, { method: 'POST', body: { optionId } }),
    remove: (id: number) => http<undefined>(`/polls/${id}`, { method: 'DELETE' })
  }

  /** Comments, likes, views and bookmarks — identical across content kinds. */
  const engagementApi = {
    comments: (kind: ContentKind, id: number, page = 1, opts: { threaded?: boolean; sort?: CommentSort } = {}) =>
      http<Paginated<Comment>>(`/${kind}/${id}/comments`, { query: { page, pageSize: 20, threaded: opts.threaded ? 1 : undefined, sort: opts.sort } }),
    addComment: (kind: ContentKind, id: number, content: string, parentId?: number) =>
      http<Comment>(`/${kind}/${id}/comments`, { method: 'POST', body: { content, parentId } }),
    editComment: (commentId: number, content: string) => http<Comment>(`/comments/${commentId}`, { method: 'PATCH', body: { content } }),
    likeComment: (commentId: number) => http<{ liked: boolean; likeCount: number }>(`/comments/${commentId}/like`, { method: 'PUT' }),
    unlikeComment: (commentId: number) => http<{ liked: boolean; likeCount: number }>(`/comments/${commentId}/like`, { method: 'DELETE' }),
    deleteComment: (commentId: number) => http<undefined>(`/comments/${commentId}`, { method: 'DELETE' }),
    like: (kind: ContentKind, id: number) => http<{ liked: boolean; likeCount: number }>(`/${kind}/${id}/like`, { method: 'PUT' }),
    unlike: (kind: ContentKind, id: number) => http<{ liked: boolean; likeCount: number }>(`/${kind}/${id}/like`, { method: 'DELETE' }),
    bookmark: (kind: ContentKind, id: number) => http<{ bookmarked: boolean }>(`/${kind}/${id}/bookmark`, { method: 'PUT' }),
    unbookmark: (kind: ContentKind, id: number) => http<{ bookmarked: boolean }>(`/${kind}/${id}/bookmark`, { method: 'DELETE' }),
    view: (kind: ContentKind, id: number) => http<{ viewCount: number }>(`/${kind}/${id}/views`, { method: 'POST' })
  }

  const imageApi = {
    upload: (files: File[], folder: 'photos' | 'community' | 'avatars') => {
      const form = new FormData()
      for (const f of files) form.append('images', f)
      return http<ImageRef[]>('/images', { method: 'POST', body: form, query: { folder } })
    },
    remove: (id: number) => http<undefined>(`/images/${id}`, { method: 'DELETE' })
  }

  const speciesApi = {
    list: (query: { q?: string; group?: SpeciesGroup | ''; family?: string; page?: number; pageSize?: number; sort?: 'popular' | 'name' } = {}) =>
      http<Paginated<SpeciesSummary>>('/species', { query }),
    get: (id: number) => http<SpeciesDetail>(`/species/${id}`),
    distribution: (id: number) => http<SpeciesDistribution>(`/species/${id}/distribution`),
    /** Families (with their order) and how many species each has in the guide. */
    families: (group?: SpeciesGroup | '') => http<SpeciesFamily[]>('/species/families', { query: { group: group || undefined } }),
    inSeason: (month?: number, limit = 8) => http<(SpeciesSummary & { monthCount: number })[]>('/species/in-season', { query: { month, limit } }),
    /** In-season species per area, each in its local month. */
    inSeasonByArea: (month?: number, limit = 6) =>
      http<{ area: import('./places').AreaKey; items: (SpeciesSummary & { monthCount: number })[] }[]>('/species/in-season/areas', { query: { month, limit } })
  }

  const notificationApi = {
    list: (page = 1) => http<Paginated<AppNotification>>('/notifications', { query: { page, pageSize: 15 } }),
    unreadCount: () => http<{ count: number }>('/notifications/unread-count'),
    markRead: (ids?: number[]) => http<undefined>('/notifications/read', { method: 'POST', body: ids ? { ids } : {} })
  }

  const reportApi = {
    create: (body: { targetType: ReportTargetType; targetId: number; reason: ReportReason; note?: string }) =>
      http<{ id: number }>('/reports', { method: 'POST', body })
  }

  const metaApi = {
    tags: () => http<TagGroup[]>('/meta/tags'),
    config: () => http<{ avatarCount: number; translate?: boolean; googleSignIn?: boolean }>('/meta/config')
  }

  const translateApi = {
    translate: (texts: string[], target: Locale) =>
      http<{ translations: string[] }>('/translate', { method: 'POST', body: { texts, target } }).then((r) => r.translations)
  }

  return {
    ...createCommunityV3Api(http as unknown as V3Http),
    ...createPlaceApi(http as unknown as Parameters<typeof createPlaceApi>[0]),
    ...createOutingApi(http as unknown as Parameters<typeof createOutingApi>[0]),
    authApi,
    userApi,
    feedApi,
    articleApi,
    photoApi,
    communityApi,
    pollApi,
    engagementApi,
    imageApi,
    speciesApi,
    notificationApi,
    reportApi,
    metaApi,
    translateApi
  }
}

export type Api = ReturnType<typeof createApi>
