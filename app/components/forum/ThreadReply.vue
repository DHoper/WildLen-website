<script setup lang="ts">
import { ref } from 'vue'
import { CheckBadgeIcon, HeartIcon, ChatBubbleLeftIcon, PencilIcon, TrashIcon } from '@heroicons/vue/24/outline'
import { HeartIcon as HeartSolid, CheckBadgeIcon as CheckSolid } from '@heroicons/vue/24/solid'
import type { Comment } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import ContentMenu from '~/components/content/ContentMenu.vue'
import Translatable from '~/components/content/Translatable.vue'

/** A single reply (top-level or nested). Actions bubble up to ThreadComments. */
const props = defineProps<{
  reply: Comment
  accepted?: boolean
  canAccept?: boolean
  nested?: boolean
  locked?: boolean
}>()
const emit = defineEmits<{
  reply: [comment: Comment]
  like: [comment: Comment]
  remove: [comment: Comment]
  save: [comment: Comment, content: string]
  accept: [comment: Comment]
}>()

const auth = useAuthStore()
const { t } = useI18n()
const { timeAgo, formatDateTime } = useFormat()

const editing = ref(false)
const draft = ref('')
const startEdit = () => {
  draft.value = props.reply.content
  editing.value = true
}
const save = () => {
  if (!draft.value.trim()) return
  emit('save', props.reply, draft.value.trim())
  editing.value = false
}
</script>

<template>
  <article
    :id="`comment-${reply.id}`"
    class="group flex scroll-mt-24 gap-3.5"
    :class="nested ? 'pt-4' : accepted ? '-mx-4 rounded-xl border border-forest-500/30 bg-forest-100/35 px-4 py-5' : 'border-t border-line/80 py-5'"
  >
    <NuxtLinkLocale :to="`/users/${reply.author.id}`" class="shrink-0">
      <UserAvatar :index="reply.author.avatarIndex" :src="reply.author.avatarUrl" :size="nested ? 28 : 36" :name="reply.author.username" />
    </NuxtLinkLocale>
    <div class="min-w-0 flex-1">
      <div>
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <NuxtLinkLocale :to="`/users/${reply.author.id}`" class="font-semibold hover:text-forest-600">{{ reply.author.username }}</NuxtLinkLocale>
          <span v-if="reply.isAuthor" class="rounded border border-line px-1.5 text-[11px] font-medium text-ink-soft">{{ t('forum.thread.op') }}</span>
          <span v-if="reply.author.role === 'ADMIN'" class="rounded border border-ochre-300 px-1.5 text-[11px] font-medium text-ochre-700">{{ t('common.official') }}</span>
          <span v-if="accepted" class="inline-flex items-center gap-1 text-xs font-semibold text-forest-700"><CheckSolid class="size-4" />{{ t('forum.thread.accepted') }}</span>
          <time :datetime="reply.createdAt" :title="formatDateTime(reply.createdAt)" class="text-xs text-muted">{{ timeAgo(reply.createdAt) }}<template v-if="reply.edited"> · {{ t('forum.thread.edited') }}</template></time>
        </div>
        <form v-if="editing" class="mt-2" @submit.prevent="save">
          <textarea v-model="draft" rows="3" maxlength="1000" class="input resize-none text-sm" @keydown.meta.enter="save" @keydown.ctrl.enter="save" />
          <div class="mt-2 flex justify-end gap-2">
            <button type="button" class="btn btn-ghost btn-sm" @click="editing = false">{{ t('common.cancel') }}</button>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="!draft.trim()">{{ t('forum.thread.save') }}</button>
          </div>
        </form>
        <Translatable v-else v-slot="{ out }" :texts="[reply.content]" compact>
          <p class="mt-1 text-[0.95rem] leading-relaxed break-words whitespace-pre-line">{{ out[0] }}</p>
        </Translatable>
      </div>

      <!-- Actions -->
      <div class="mt-2 -ml-2 flex items-center gap-1 text-xs text-muted">
        <button type="button" class="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-rust-100/60 hover:text-rust-500" :class="reply.likedByMe ? 'text-rust-500' : ''" :aria-pressed="!!reply.likedByMe" :aria-label="reply.likedByMe ? t('like.unlike') : t('like.like')" @click="emit('like', reply)">
          <component :is="reply.likedByMe ? HeartSolid : HeartIcon" class="size-4" /><span v-if="reply.likeCount" class="tabular-nums">{{ reply.likeCount }}</span>
        </button>
        <button v-if="!locked" type="button" class="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-paper-2 hover:text-ink" @click="emit('reply', reply)">
          <ChatBubbleLeftIcon class="size-4" />{{ t('forum.thread.reply') }}
        </button>
        <button v-if="canAccept && !nested" type="button" class="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-forest-100 hover:text-forest-700" :class="accepted ? 'text-forest-700' : ''" @click="emit('accept', reply)">
          <CheckBadgeIcon class="size-4" />{{ accepted ? t('forum.thread.unaccept') : t('forum.thread.acceptAnswer') }}
        </button>
        <span class="ml-auto flex items-center opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
          <template v-if="auth.canEdit(reply.author.id)">
            <button v-if="auth.user?.id === reply.author.id" type="button" class="rounded-full p-1.5 hover:bg-paper-2 hover:text-ink" :aria-label="t('forum.thread.edit')" @click="startEdit"><PencilIcon class="size-4" /></button>
            <button type="button" class="rounded-full p-1.5 hover:bg-rust-100 hover:text-rust-500" :aria-label="t('comments.delete')" @click="emit('remove', reply)"><TrashIcon class="size-4" /></button>
          </template>
          <ContentMenu v-else target-type="comment" :target-id="reply.id" :author="reply.author" />
        </span>
      </div>

      <slot />
    </div>
  </article>
</template>
