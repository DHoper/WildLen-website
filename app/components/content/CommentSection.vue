<script setup lang="ts">
import Translatable from './Translatable.vue'
import { computed, ref } from 'vue'
import { useInfiniteQuery, useQueryClient } from '@tanstack/vue-query'
import { TrashIcon } from '@heroicons/vue/24/outline'
import type { ContentKind } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import AuthorLine from './AuthorLine.vue'
import ContentMenu from './ContentMenu.vue'

const props = defineProps<{ kind: ContentKind; id: number }>()
const emit = defineEmits<{ countChange: [delta: number] }>()

const auth = useAuthStore()
const ui = useUiStore()
const { engagementApi } = useApi()
const { t } = useI18n()
const route = useRoute()
const qc = useQueryClient()
const key = computed(() => ['comments', props.kind, props.id])

const query = useInfiniteQuery({
  queryKey: key,
  queryFn: ({ pageParam }) => engagementApi.comments(props.kind, props.id, pageParam),
  initialPageParam: 1,
  getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  // Loaded after hydration; SSR renders the page without comments.
  enabled: import.meta.client
})

const comments = computed(() => query.data.value?.pages.flatMap((p) => p.items) ?? [])
const total = computed(() => query.data.value?.pages[0]?.total ?? 0)

const draft = ref('')
const sending = ref(false)
const MAX = 1000

const submit = async () => {
  const content = draft.value.trim()
  if (!content || sending.value) return
  sending.value = true
  try {
    await engagementApi.addComment(props.kind, props.id, content)
    draft.value = ''
    emit('countChange', 1)
    await qc.invalidateQueries({ queryKey: key.value })
  } catch (err) {
    ui.toastError(err)
  } finally {
    sending.value = false
  }
}

const remove = async (commentId: number) => {
  const ok = await ui.confirm({ title: t('comments.deleteTitle'), message: t('comments.deleteMessage'), confirmText: t('common.delete'), danger: true })
  if (!ok) return
  try {
    await engagementApi.deleteComment(commentId)
    emit('countChange', -1)
    await qc.invalidateQueries({ queryKey: key.value })
    ui.toast(t('comments.deleted'))
  } catch (err) {
    ui.toastError(err)
  }
}
</script>

<template>
  <section aria-labelledby="comments-title">
    <h2 id="comments-title" class="text-xl font-bold">
      {{ t('comments.title') }} <span class="ml-1 font-sans text-base font-normal text-muted">{{ total }}</span>
    </h2>

    <form v-if="auth.user" class="mt-5 flex gap-3" @submit.prevent="submit">
      <UserAvatar :index="auth.user.avatarIndex" :src="auth.user.avatarUrl" :name="auth.user.username" :size="40" class="hidden sm:block" />
      <div class="flex-1">
        <textarea v-model="draft" rows="3" :maxlength="MAX" class="input resize-none" :placeholder="t('comments.placeholder')" @keydown.meta.enter="submit" @keydown.ctrl.enter="submit" />
        <div class="mt-2 flex items-center justify-between">
          <span class="text-xs text-muted">{{ t('common.remaining', { n: draft.length, max: MAX }) }}</span>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="!draft.trim() || sending">
            {{ sending ? t('comments.sending') : t('comments.send') }}
          </button>
        </div>
      </div>
    </form>
    <div v-else class="mt-5 rounded-xl bg-paper-2/70 px-5 py-4 text-sm text-ink-soft">
      <NuxtLinkLocale :to="{ path: '/login', query: { redirect: route.fullPath } }" class="font-medium text-forest-600 underline underline-offset-4">{{ t('comments.signIn') }}</NuxtLinkLocale>{{ t('comments.signInSuffix') }}
    </div>

    <ul class="mt-8 divide-y divide-line/70">
      <li v-for="c in comments" :key="c.id" class="group py-5">
        <div class="flex items-start justify-between gap-3">
          <AuthorLine :author="c.author" :date="c.createdAt" />
          <button
            v-if="auth.canEdit(c.author.id)"
            type="button"
            class="rounded-full p-1.5 text-muted transition hover:bg-rust-100 hover:text-rust-500 sm:opacity-0 sm:group-hover:opacity-100"
            :aria-label="t('comments.delete')"
            @click="remove(c.id)"
          >
            <TrashIcon class="size-4" />
          </button>
          <ContentMenu v-else target-type="comment" :target-id="c.id" :author="c.author" class="sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100" />
        </div>
        <Translatable v-slot="{ out }" :texts="[c.content]" class="pl-[42px]" compact>
          <p class="mt-2.5 text-[0.95rem] leading-relaxed break-words whitespace-pre-line">{{ out[0] }}</p>
        </Translatable>
      </li>
    </ul>

    <p v-if="!query.isPending.value && !comments.length" class="py-6 text-center text-sm text-muted">{{ t('comments.empty') }}</p>

    <div v-if="query.hasNextPage.value" class="mt-4 text-center">
      <button type="button" class="btn btn-outline btn-sm" :disabled="query.isFetchingNextPage.value" @click="query.fetchNextPage()">{{ t('comments.loadMore') }}</button>
    </div>
  </section>
</template>
