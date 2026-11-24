<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { BellIcon, ChatBubbleOvalLeftIcon, HeartIcon, UserPlusIcon, MagnifyingGlassCircleIcon, CheckBadgeIcon, PresentationChartLineIcon, MapIcon } from '@heroicons/vue/24/outline'
import type { AppNotification } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'

defineProps<{ light?: boolean }>()

const { notificationApi } = useApi()
const { t } = useI18n()
const { timeAgo, isEn } = useFormat()
const localePath = useLocalePath()
const qc = useQueryClient()
const open = ref(false)
const el = ref<HTMLElement | null>(null)
useClickOutside(el, () => (open.value = false))

// Cheap poll for the badge (browser only); the list loads when the panel opens.
const unread = useQuery({
  queryKey: ['notifications', 'unread'],
  queryFn: notificationApi.unreadCount,
  refetchInterval: 60_000,
  enabled: import.meta.client
})
const list = useQuery({ queryKey: ['notifications', 'list'], queryFn: () => notificationApi.list(1), enabled: open })
watch(open, (o) => o && list.refetch())

const count = computed(() => unread.data.value?.count ?? 0)
const items = computed(() => list.data.value?.items ?? [])

const ICON = { LIKE: HeartIcon, COMMENT: ChatBubbleOvalLeftIcon, FOLLOW: UserPlusIcon, IDENTIFICATION: MagnifyingGlassCircleIcon, ANSWER_ACCEPTED: CheckBadgeIcon, CRITIQUE: PresentationChartLineIcon, TRIP_JOINED: MapIcon, TRIP_CONFIRMED: MapIcon }
const ICON_BG = { LIKE: 'bg-rust-500', COMMENT: 'bg-forest-600', FOLLOW: 'bg-ochre-500', IDENTIFICATION: 'bg-[#22577a]', ANSWER_ACCEPTED: 'bg-forest-700', CRITIQUE: 'bg-ochre-600', TRIP_JOINED: 'bg-forest-600', TRIP_CONFIRMED: 'bg-forest-700' }

const targetPath = (n: AppNotification) => {
  if (n.type === 'FOLLOW') return `/users/${n.actor.id}`
  if (!n.target) return null
  if (n.type === 'CRITIQUE') return `/gallery/${n.target.id}#critique`
  return { photo: '/gallery/', community: '/community/posts/', article: '/articles/', trip: '/trips/' }[n.target.type] + n.target.id
}
const message = (n: AppNotification) =>
  t(`notifications.${n.type}`, {
    actor: escapeHtml(n.actor.username),
    noun: t(`notifications.nouns.${n.target?.type ?? 'default'}`)
  }) + (n.target ? quote(escapeHtml(n.target.title)) : '')
const quote = (s: string) => (isEn.value ? ` “${s}”` : `「${s}」`)

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
const openItem = (n: AppNotification) => {
  open.value = false
  if (!n.readAt) notificationApi.markRead([n.id]).then(refresh).catch(() => undefined)
  const path = targetPath(n)
  if (path) navigateTo(localePath(path))
}
const markAll = async () => {
  await notificationApi.markRead().catch(() => undefined)
  refresh()
}
</script>

<template>
  <div ref="el" class="relative">
    <button
      type="button"
      class="relative rounded-full p-2 transition"
      :class="light ? 'hover:bg-white/10' : 'hover:bg-paper-2'"
      :aria-label="count ? t('notifications.unread', { n: count }) : t('notifications.title')"
      :aria-expanded="open"
      @click="open = !open"
    >
      <BellIcon class="size-6" />
      <span
        v-if="count"
        class="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-rust-500 px-1 text-[10px] leading-4 font-bold text-white ring-2"
        :class="light ? 'ring-transparent' : 'ring-paper'"
      >
        {{ count > 99 ? '99+' : count }}
      </span>
    </button>

    <Transition name="pop">
      <div v-if="open" class="card absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden text-ink">
        <div class="flex items-center justify-between border-b border-line px-4 py-3">
          <p class="font-bold">{{ t('notifications.title') }}</p>
          <button v-if="count" type="button" class="text-xs text-forest-600 hover:underline" @click="markAll">{{ t('notifications.markAll') }}</button>
        </div>
        <ul class="max-h-[60vh] divide-y divide-line/60 overflow-y-auto">
          <li v-for="n in items" :key="n.id">
            <button type="button" class="flex w-full gap-3 px-4 py-3 text-left transition hover:bg-paper" :class="n.readAt ? '' : 'bg-ochre-100/40'" @click="openItem(n)">
              <span class="relative shrink-0">
                <UserAvatar :index="n.actor.avatarIndex" :src="n.actor.avatarUrl" :name="n.actor.username" :size="36" />
                <span class="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full text-white ring-2 ring-white" :class="ICON_BG[n.type]">
                  <component :is="ICON[n.type]" class="size-3" stroke-width="2.5" />
                </span>
              </span>
              <span class="min-w-0 flex-1 text-sm">
                <span class="line-clamp-2" v-html="message(n)" />
                <span v-if="n.comment" class="mt-1 line-clamp-1 block text-xs text-ink-soft">{{ quote(n.comment.excerpt).trim() }}</span>
                <span class="mt-1 block text-xs text-muted">{{ timeAgo(n.createdAt) }}</span>
              </span>
              <span v-if="!n.readAt" class="mt-2 size-2 shrink-0 rounded-full bg-rust-500" :aria-label="t('notifications.unreadDot')" />
            </button>
          </li>
          <li v-if="list.isLoading.value" class="p-6 text-center text-sm text-muted">{{ t('common.loading') }}</li>
          <li v-else-if="!items.length" class="p-8 text-center text-sm text-muted" v-html="t('notifications.empty')" />
        </ul>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
</style>
