<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useInfiniteQuery, useQueryClient } from '@tanstack/vue-query'
import { LockClosedIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { Comment, CommunityPost, CommentSort } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import ThreadReply from './ThreadReply.vue'

/** Threaded replies for a forum topic: nesting, likes, edit, best answer. */
const props = defineProps<{ post: CommunityPost }>()
const emit = defineEmits<{ accepted: [commentId: number | null] }>()

const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const route = useRoute()
const { t } = useI18n()
const { engagementApi, communityApi } = useApi()
const requireAuth = useRequireAuth()

const sort = ref<CommentSort>('oldest')
const key = computed(() => ['comments', 'community-posts', props.post.id, 'threaded', sort.value])
const query = useInfiniteQuery({
  queryKey: key,
  queryFn: ({ pageParam }) => engagementApi.comments('community-posts', props.post.id, pageParam, { threaded: true, sort: sort.value }),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  enabled: import.meta.client
})
const threads = computed(() => query.data.value?.pages.flatMap((p) => p.items) ?? [])
const total = computed(() => props.post.replyCount ?? props.post.commentCount)

const acceptedId = computed(() => props.post.acceptedCommentId ?? null)
// The accepted answer's thread is shown first (once — not duplicated), highlighted.
const ordered = computed(() => {
  const i = threads.value.findIndex((c) => c.id === acceptedId.value)
  return i < 0 ? threads.value : [threads.value[i]!, ...threads.value.slice(0, i), ...threads.value.slice(i + 1)]
})
const canAccept = computed(() => props.post.type === 'QUESTION' && auth.canEdit(props.post.author.id))
const locked = computed(() => !!props.post.locked && !auth.isAdmin)

// ── Composer ──
const composer = ref<HTMLTextAreaElement | null>(null)
const draft = ref('')
const replyTo = ref<Comment | null>(null)
const sending = ref(false)

const startReply = async (c: Comment) => {
  if (!requireAuth(t('forum.thread.signInToReply'))) return
  // Replies to a nested reply attach to its top-level parent (one level of nesting).
  replyTo.value = c
  await nextTick()
  composer.value?.focus()
  composer.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['comments', 'community-posts', props.post.id] }), qc.invalidateQueries({ queryKey: ['post', props.post.id] })])

const send = async () => {
  const content = draft.value.trim()
  if (!content || sending.value) return
  sending.value = true
  try {
    const parentId = replyTo.value ? (replyTo.value.parentId ?? replyTo.value.id) : undefined
    const c = await engagementApi.addComment('community-posts', props.post.id, content, parentId)
    draft.value = ''
    replyTo.value = null
    await refresh()
    await nextTick()
    document.getElementById(`comment-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  } catch (err) {
    ui.toastError(err)
  } finally {
    sending.value = false
  }
}

// ── Reply actions ──
const patchReply = (id: number, patch: Partial<Comment>) => {
  qc.setQueryData(key.value, (old: typeof query.data.value) =>
    old
      ? {
          ...old,
          pages: old.pages.map((p) => ({
            ...p,
            items: p.items.map((c) =>
              c.id === id ? { ...c, ...patch } : { ...c, replies: c.replies?.map((r) => (r.id === id ? { ...r, ...patch } : r)) }
            )
          }))
        }
      : old
  )
}

const like = async (c: Comment) => {
  if (!requireAuth(t('like.signIn'))) return
  const liked = !c.likedByMe
  patchReply(c.id, { likedByMe: liked, likeCount: (c.likeCount ?? 0) + (liked ? 1 : -1) })
  try {
    const res = liked ? await engagementApi.likeComment(c.id) : await engagementApi.unlikeComment(c.id)
    patchReply(c.id, { likedByMe: res.liked, likeCount: res.likeCount })
  } catch (err) {
    patchReply(c.id, { likedByMe: c.likedByMe, likeCount: c.likeCount })
    ui.toastError(err)
  }
}

const save = async (c: Comment, content: string) => {
  try {
    const updated = await engagementApi.editComment(c.id, content)
    patchReply(c.id, { content: updated.content, edited: true })
  } catch (err) {
    ui.toastError(err)
  }
}

const remove = async (c: Comment) => {
  const ok = await ui.confirm({ title: t('comments.deleteTitle'), message: t('comments.deleteMessage'), confirmText: t('common.delete'), danger: true })
  if (!ok) return
  try {
    await engagementApi.deleteComment(c.id)
    await refresh()
    ui.toast(t('comments.deleted'))
  } catch (err) {
    ui.toastError(err)
  }
}

const accept = async (c: Comment) => {
  try {
    const updated = c.id === acceptedId.value ? await communityApi.unaccept(props.post.id) : await communityApi.accept(props.post.id, c.id)
    qc.setQueryData(['post', props.post.id], updated)
    emit('accepted', updated.acceptedCommentId ?? null)
    if (updated.acceptedCommentId) ui.toast(t('forum.thread.acceptedToast'))
    qc.invalidateQueries({ queryKey: ['community'] })
  } catch (err) {
    ui.toastError(err)
  }
}

const expanded = ref(new Set<number>())
const toggle = (id: number) => {
  const s = new Set(expanded.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  expanded.value = s
}
const visibleReplies = (c: Comment) => (expanded.value.has(c.id) || (c.replies?.length ?? 0) <= 3 ? (c.replies ?? []) : (c.replies ?? []).slice(-2))
</script>

<template>
  <section aria-labelledby="replies-title">
    <div class="flex items-center justify-between gap-3">
      <h2 id="replies-title" class="font-sans text-base font-semibold tracking-normal">{{ t('forum.thread.repliesCount', { n: total }) }}</h2>
      <div class="flex gap-4 text-sm">
        <button v-for="s in (['oldest', 'newest', 'top'] as const)" :key="s" type="button" class="transition-colors" :class="sort === s ? 'font-semibold text-ink' : 'text-muted hover:text-ink'" :aria-pressed="sort === s" @click="sort = s">{{ t(`forum.thread.sort.${s}`) }}</button>
      </div>
    </div>

    <div class="mt-4">
      <div v-if="query.isPending.value" class="space-y-4">
        <div v-for="i in 3" :key="i" class="flex gap-3"><div class="size-9 animate-pulse rounded-full bg-paper-2" /><div class="h-16 flex-1 animate-pulse rounded-lg bg-paper-2" /></div>
      </div>
      <p v-else-if="!threads.length" class="border-t border-line/80 py-10 text-center text-sm text-muted">{{ t('forum.thread.empty') }}</p>
      <ThreadReply
        v-for="c in ordered"
        :key="c.id"
        :reply="c"
        :accepted="c.id === acceptedId"
        :can-accept="canAccept"
        :locked="locked"
        @reply="startReply"
        @like="like"
        @remove="remove"
        @save="save"
        @accept="accept"
      >
        <div v-if="c.replies?.length" class="mt-2 border-l border-line pl-4">
          <button v-if="c.replies.length > 3" type="button" class="mt-3 text-xs font-medium text-forest-600 hover:underline" @click="toggle(c.id)">
            {{ expanded.has(c.id) ? t('forum.thread.hideReplies') : t('forum.thread.showReplies', { n: c.replies.length }) }}
          </button>
          <ThreadReply v-for="r in visibleReplies(c)" :key="r.id" :reply="r" nested :locked="locked" @reply="startReply" @like="like" @remove="remove" @save="save" />
        </div>
      </ThreadReply>
      <div v-if="query.hasNextPage.value" class="border-t border-line/80 pt-5 text-center">
        <button type="button" class="btn btn-outline btn-sm" :disabled="query.isFetchingNextPage.value" @click="query.fetchNextPage()">{{ t('comments.loadMore') }}</button>
      </div>
    </div>

    <!-- Composer -->
    <div class="mt-6 rounded-xl border border-line bg-white p-4">
      <p v-if="locked" class="flex items-center justify-center gap-2 py-2 text-sm text-muted"><LockClosedIcon class="size-4" />{{ t('forum.thread.lockedNotice') }}</p>
      <form v-else-if="auth.user" class="flex gap-3" @submit.prevent="send">
        <UserAvatar :index="auth.user.avatarIndex" :src="auth.user.avatarUrl" :name="auth.user.username" :size="36" class="hidden sm:block" />
        <div class="flex-1">
          <p v-if="replyTo" class="mb-2 inline-flex items-center gap-1.5 rounded-full bg-forest-100 px-3 py-1 text-xs text-forest-700">
            {{ t('forum.thread.replyTo', { name: replyTo.author.username }) }}
            <button type="button" class="rounded-full hover:text-ink" :aria-label="t('common.cancel')" @click="replyTo = null"><XMarkIcon class="size-3.5" /></button>
          </p>
          <div class="flex items-end gap-2">
            <textarea
              ref="composer"
              v-model="draft"
              rows="2"
              maxlength="1000"
              class="input min-h-11 resize-y"
              :placeholder="t('forum.thread.replyPlaceholder')"
              @keydown.meta.enter="send"
              @keydown.ctrl.enter="send"
            />
            <button type="submit" class="btn btn-primary shrink-0" :disabled="!draft.trim() || sending">{{ t('forum.thread.send') }}</button>
          </div>
        </div>
      </form>
      <p v-else class="text-center text-sm text-ink-soft">
        <NuxtLinkLocale :to="{ path: '/login', query: { redirect: route.fullPath } }" class="font-medium text-forest-600 underline underline-offset-4">{{ t('comments.signIn') }}</NuxtLinkLocale>{{ t('comments.signInSuffix') }}
      </p>
    </div>
  </section>
</template>
