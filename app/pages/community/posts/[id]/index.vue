<script setup lang="ts">
import { computed } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ChevronRightIcon,
  EyeIcon,
  PencilSquareIcon,
  TrashIcon,
  LinkIcon,
  LockClosedIcon,
  ChatBubbleLeftIcon
} from '@heroicons/vue/24/outline'
import {
  CheckCircleIcon,
  QuestionMarkCircleIcon,
  MapPinIcon as PinIcon
} from '@heroicons/vue/24/solid'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import LikeButton from '~/components/content/LikeButton.vue'
import BookmarkButton from '~/components/content/BookmarkButton.vue'
import ContentMenu from '~/components/content/ContentMenu.vue'
import RichContent from '~/components/content/RichContent.vue'
import Translatable from '~/components/content/Translatable.vue'
import CategoryBadge from '~/components/forum/CategoryBadge.vue'
import AvatarStack from '~/components/forum/AvatarStack.vue'
import ThreadComments from '~/components/forum/ThreadComments.vue'

const id = useRouteId()
const { t } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const localePath = useLocalePath()
const { communityApi } = useApi()
const { formatDate, formatDateTime, timeAgo, compact } = useFormat()
const { labelOf } = useTags()

const query = useQuery({
  queryKey: computed(() => ['post', id.value]),
  queryFn: () => communityApi.get(id.value)
})
useServerPrefetch(query)
const post = computed(() => query.data.value)
const notFound = computed(
  () => query.error.value instanceof ApiError && query.error.value.status === 404
)
useRecordView('community-posts', id)

const related = useQuery({
  queryKey: computed(() => ['community', 'related', post.value?.category?.key]),
  queryFn: () =>
    communityApi.list({ category: post.value!.category!.key, pageSize: 6, sort: 'activity' }),
  enabled: computed(() => import.meta.client && !!post.value?.category)
})
const relatedItems = computed(() =>
  (related.data.value?.items ?? []).filter((p) => p.id !== id.value).slice(0, 5)
)
// Text runs of the opening post, for translation (non-text inserts such as images stay as they are).
const opTexts = computed(() =>
  (post.value?.content.ops ?? []).map((o) => (typeof o.insert === 'string' ? o.insert : ''))
)
const withTexts = (texts: string[]) => ({
  ops: (post.value?.content.ops ?? []).map((o, i) =>
    typeof o.insert === 'string' ? { ...o, insert: texts[i] ?? o.insert } : o
  )
})
const people = computed(() =>
  post.value
    ? [
        post.value.author,
        ...(post.value.participants ?? []).filter((p) => p.id !== post.value!.author.id)
      ]
    : []
)

const remove = async () => {
  const ok = await ui.confirm({
    title: t('post.deleteTitle'),
    message: t('post.deleteMessage'),
    confirmText: t('common.delete'),
    danger: true
  })
  if (!ok) return
  try {
    await communityApi.remove(id.value)
    qc.invalidateQueries({ queryKey: ['community'] })
    ui.toast(t('post.deleted'))
    navigateTo(localePath('/community'), { replace: true })
  } catch (err) {
    ui.toastError(err)
  }
}

const moderate = async (patch: { pinned?: boolean; locked?: boolean }) => {
  try {
    qc.setQueryData(['post', id.value], await communityApi.moderate(id.value, patch))
    qc.invalidateQueries({ queryKey: ['community'] })
    ui.toast(t('forum.thread.moderated'))
  } catch (err) {
    ui.toastError(err)
  }
}

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href)
    ui.toast(t('common.linkCopied'))
  } catch {
    ui.toast(t('common.copyFailed'), 'error')
  }
}
const jumpToAnswer = () =>
  document
    .getElementById(`comment-${post.value?.acceptedCommentId}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'center' })

usePageSeo(() => ({
  title: post.value?.title,
  description: post.value?.excerpt,
  image: post.value?.coverUrl,
  type: 'article'
}))
</script>

<template>
  <div>
    <div class="container-page py-8">
      <StateBlock v-if="notFound" :title="t('post.notFound')" :message="t('post.notFoundHint')">
        <NuxtLinkLocale to="/community" class="btn btn-primary">{{
          t('forum.title')
        }}</NuxtLinkLocale>
      </StateBlock>
      <StateBlock
        v-else-if="query.isError.value"
        kind="error"
        :title="t('photo.loadFailed')"
        @retry="query.refetch()"
      />
      <div v-else-if="!post" class="max-w-3xl space-y-4">
        <div class="h-10 w-2/3 animate-pulse rounded-lg bg-paper-2" />
        <div class="h-64 animate-pulse rounded-xl bg-paper-2" />
      </div>

      <template v-else>
        <!-- Breadcrumb -->
        <nav class="flex items-center gap-1.5 text-sm text-muted" aria-label="Breadcrumb">
          <NuxtLinkLocale to="/community" class="hover:text-ink">{{
            t('forum.title')
          }}</NuxtLinkLocale>
          <template v-if="post.category">
            <ChevronRightIcon class="size-3.5" />
            <NuxtLinkLocale :to="`/community/c/${post.category.key}`" class="hover:text-ink">{{
              post.category.name
            }}</NuxtLinkLocale>
          </template>
        </nav>

        <div class="mt-4 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div class="min-w-0">
            <!-- Title block -->
            <header class="border-b border-line pb-5">
              <h1 class="text-2xl leading-snug font-black text-balance sm:text-[2rem]">
                {{ post.title }}
              </h1>
              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <CategoryBadge v-if="post.category" :category="post.category" size="md" />
                <span
                  v-if="post.type === 'QUESTION'"
                  class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  :class="
                    post.solved ? 'bg-forest-100 text-forest-700' : 'bg-[#e3ecf3] text-[#22577a]'
                  "
                >
                  <component
                    :is="post.solved ? CheckCircleIcon : QuestionMarkCircleIcon"
                    class="size-3.5"
                  />{{ post.solved ? t('forum.solved') : t('forum.unsolvedQuestion') }}
                </span>
                <span
                  v-if="post.pinned"
                  class="inline-flex items-center gap-1 text-xs font-medium text-ochre-600"
                  ><PinIcon class="size-3.5" />{{ t('forum.pinned') }}</span
                >
                <span
                  v-if="post.locked"
                  class="inline-flex items-center gap-1 text-xs font-medium text-muted"
                  ><LockClosedIcon class="size-3.5" />{{ t('forum.locked') }}</span
                >
              </div>
            </header>

            <!-- Opening post -->
            <article class="flex gap-4 py-6">
              <NuxtLinkLocale :to="`/users/${post.author.id}`" class="shrink-0"
                ><UserAvatar
                  :index="post.author.avatarIndex"
                  :src="post.author.avatarUrl"
                  :size="40"
                  :name="post.author.username"
              /></NuxtLinkLocale>
              <div class="min-w-0 flex-1">
                <div class="flex items-start justify-between gap-3">
                  <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <NuxtLinkLocale
                      :to="`/users/${post.author.id}`"
                      class="font-semibold hover:text-forest-600"
                      >{{ post.author.username }}</NuxtLinkLocale
                    >
                    <span
                      v-if="post.author.role === 'ADMIN'"
                      class="rounded border border-ochre-300 px-1.5 text-[11px] font-medium text-ochre-700"
                      >{{ t('common.official') }}</span
                    >
                    <time
                      :datetime="post.createdAt"
                      :title="formatDateTime(post.createdAt)"
                      class="text-muted"
                      >{{ timeAgo(post.createdAt)
                      }}<template v-if="post.edited"> · {{ t('common.edited') }}</template></time
                    >
                  </p>
                  <div class="-mt-1.5 flex shrink-0 gap-0.5">
                    <template v-if="auth.canEdit(post.author.id)">
                      <NuxtLinkLocale
                        :to="`/community/posts/${post.id}/edit`"
                        class="rounded-full p-2 text-muted hover:bg-paper-2 hover:text-ink"
                        :aria-label="t('common.edit')"
                        ><PencilSquareIcon class="size-4"
                      /></NuxtLinkLocale>
                      <button
                        type="button"
                        class="rounded-full p-2 text-muted hover:bg-rust-100 hover:text-rust-500"
                        :aria-label="t('common.delete')"
                        @click="remove"
                      >
                        <TrashIcon class="size-4" />
                      </button>
                    </template>
                    <ContentMenu
                      v-else
                      target-type="community"
                      :target-id="post.id"
                      :author="post.author"
                    />
                  </div>
                </div>
                <Translatable v-slot="{ out, translated }" :texts="[post.title, ...opTexts]">
                  <p v-if="translated" class="mt-3 font-semibold">{{ out[0] }}</p>
                  <RichContent
                    class="mt-3"
                    :delta="translated ? withTexts(out.slice(1)) : post.content"
                  />
                </Translatable>
                <div v-if="post.tags.length" class="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  <NuxtLinkLocale
                    v-for="tag in post.tags"
                    :key="tag"
                    :to="{ path: '/community', query: { tag } }"
                    class="text-forest-600 hover:underline"
                    >#{{ labelOf(tag) }}</NuxtLinkLocale
                  >
                </div>
                <div class="mt-5 flex flex-wrap items-center gap-2">
                  <LikeButton
                    :id="post.id"
                    kind="community-posts"
                    :liked="post.likedByMe"
                    :count="post.likeCount"
                  />
                  <BookmarkButton
                    :id="post.id"
                    kind="community-posts"
                    :saved="post.bookmarkedByMe"
                    compact
                  />
                  <button type="button" class="btn btn-ghost btn-sm" @click="copyLink">
                    <LinkIcon class="size-4" /> {{ t('common.copyLink') }}
                  </button>
                  <div v-if="auth.isAdmin" class="ml-auto flex gap-1">
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      @click="moderate({ pinned: !post.pinned })"
                    >
                      <PinIcon class="size-4" />{{
                        post.pinned ? t('forum.thread.unpin') : t('forum.thread.pin')
                      }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      @click="moderate({ locked: !post.locked })"
                    >
                      <LockClosedIcon class="size-4" />{{
                        post.locked ? t('forum.thread.unlock') : t('forum.thread.lock')
                      }}
                    </button>
                  </div>
                </div>
              </div>
            </article>

            <button
              v-if="post.solved && post.acceptedCommentId"
              type="button"
              class="mb-2 flex w-full items-center gap-3 rounded-xl border border-forest-500/30 bg-forest-100/50 px-4 py-3 text-left text-sm text-forest-800 transition-colors hover:bg-forest-100"
              @click="jumpToAnswer"
            >
              <CheckCircleIcon class="size-5 shrink-0 text-forest-600" />
              <span class="flex-1">{{ t('forum.thread.acceptedBy') }}</span>
              <span class="font-medium">{{ t('forum.thread.jumpToAnswer') }}</span>
            </button>

            <ThreadComments class="mt-4" :post="post" />
          </div>

          <!-- Thread info -->
          <aside class="space-y-8 text-sm lg:sticky lg:top-24 lg:self-start">
            <dl
              class="grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-white py-3 text-center"
            >
              <div>
                <dd class="text-lg font-semibold tabular-nums">
                  {{ compact(post.replyCount ?? post.commentCount) }}
                </dd>
                <dt class="text-xs text-muted">{{ t('forum.replies') }}</dt>
              </div>
              <div>
                <dd class="text-lg font-semibold tabular-nums">{{ compact(post.viewCount) }}</dd>
                <dt class="text-xs text-muted">{{ t('forum.views') }}</dt>
              </div>
              <div>
                <dd class="text-lg font-semibold tabular-nums">{{ compact(post.likeCount) }}</dd>
                <dt class="text-xs text-muted">{{ t('like.like') }}</dt>
              </div>
            </dl>
            <div>
              <h2 class="text-[11px] font-semibold tracking-wider text-muted uppercase">
                {{ t('forum.thread.participants') }}
              </h2>
              <AvatarStack class="mt-2.5" :users="people" :max="8" :size="28" />
              <ul class="mt-3 space-y-1 text-xs text-muted">
                <li>{{ t('forum.thread.started', { date: formatDate(post.createdAt) }) }}</li>
                <li v-if="post.lastActivityAt">
                  {{ t('forum.thread.lastReply', { time: timeAgo(post.lastActivityAt) }) }}
                </li>
              </ul>
            </div>
            <section v-if="relatedItems.length">
              <h2 class="text-[11px] font-semibold tracking-wider text-muted uppercase">
                {{ t('forum.thread.related') }}
              </h2>
              <ul class="mt-2 space-y-1">
                <li v-for="r in relatedItems" :key="r.id">
                  <NuxtLinkLocale
                    :to="`/community/posts/${r.id}`"
                    class="-mx-2 block rounded-lg px-2 py-2 hover:bg-paper-2/70"
                  >
                    <span class="line-clamp-2 font-medium">{{ r.title }}</span>
                    <span class="mt-0.5 flex items-center gap-1.5 text-xs text-muted"
                      ><ChatBubbleLeftIcon class="size-3.5" />{{ r.replyCount ?? r.commentCount }}
                      <EyeIcon class="ml-1.5 size-3.5" />{{ compact(r.viewCount) }}</span
                    >
                  </NuxtLinkLocale>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </template>
    </div>
  </div>
</template>
