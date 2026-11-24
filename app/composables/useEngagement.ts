import { onMounted, ref, watch, type Ref } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import type { ContentKind } from '~/api'

const LIST_KEY: Record<ContentKind, string> = { articles: 'articles', photos: 'photos', 'community-posts': 'community' }

/** Sends anonymous users to sign in (with a toast) and returns false; true when signed in. */
export const useRequireAuth = () => {
  const auth = useAuthStore()
  const ui = useUiStore()
  const route = useRoute()
  const localePath = useLocalePath()
  return (message: string) => {
    if (auth.isLoggedIn) return true
    ui.toast(message, 'info')
    navigateTo({ path: localePath('/login'), query: { redirect: route.fullPath } })
    return false
  }
}

/** Records one view per item per browser session. */
export const useRecordView = (kind: ContentKind, id: Ref<number> | number) => {
  const { engagementApi } = useApi()
  const record = (value: number) => {
    const key = `wildlens.viewed.${kind}.${value}`
    try {
      if (sessionStorage.getItem(key)) return
      sessionStorage.setItem(key, '1')
    } catch {
      /* storage unavailable */
    }
    engagementApi.view(kind, value).catch(() => undefined)
  }
  onMounted(() => record(typeof id === 'number' ? id : id.value))
  if (typeof id !== 'number') watch(id, record)
}

/** Optimistic like toggle. */
export const useLike = (kind: ContentKind, id: () => number, initial: () => { liked: boolean; count: number } | undefined) => {
  const { engagementApi } = useApi()
  const ui = useUiStore()
  const qc = useQueryClient()
  const { t } = useI18n()
  const requireAuth = useRequireAuth()
  const liked = ref(false)
  const count = ref(0)
  const busy = ref(false)

  watch(
    initial,
    (v) => {
      if (v) {
        liked.value = v.liked
        count.value = v.count
      }
    },
    { immediate: true }
  )

  const toggle = async () => {
    if (!requireAuth(t('like.signIn')) || busy.value) return
    busy.value = true
    const prev = { liked: liked.value, count: count.value }
    liked.value = !prev.liked
    count.value += liked.value ? 1 : -1
    try {
      const res = prev.liked ? await engagementApi.unlike(kind, id()) : await engagementApi.like(kind, id())
      liked.value = res.liked
      count.value = res.likeCount
      qc.invalidateQueries({ queryKey: [LIST_KEY[kind]], refetchType: 'none' })
    } catch (err) {
      liked.value = prev.liked
      count.value = prev.count
      ui.toastError(err)
    } finally {
      busy.value = false
    }
  }

  return { liked, count, toggle }
}

/** Optimistic bookmark toggle. */
export const useBookmark = (kind: ContentKind, id: () => number, initial: () => boolean | undefined) => {
  const { engagementApi } = useApi()
  const ui = useUiStore()
  const qc = useQueryClient()
  const { t } = useI18n()
  const requireAuth = useRequireAuth()
  const saved = ref(false)
  const busy = ref(false)
  watch(initial, (v) => (saved.value = !!v), { immediate: true })

  const toggle = async () => {
    if (!requireAuth(t('bookmark.signIn')) || busy.value) return
    busy.value = true
    const prev = saved.value
    saved.value = !prev
    try {
      const res = prev ? await engagementApi.unbookmark(kind, id()) : await engagementApi.bookmark(kind, id())
      saved.value = res.bookmarked
      ui.toast(res.bookmarked ? t('bookmark.added') : t('bookmark.removed'), 'info')
      qc.invalidateQueries({ queryKey: ['bookmarks'] })
    } catch (err) {
      saved.value = prev
      ui.toastError(err)
    } finally {
      busy.value = false
    }
  }
  return { saved, toggle }
}
