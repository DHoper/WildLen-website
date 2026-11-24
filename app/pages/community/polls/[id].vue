<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  LockClosedIcon,
  TrashIcon,
  UsersIcon
} from '@heroicons/vue/24/outline'
import { ApiError } from '~/api'
import StateBlock from '~/components/ui/StateBlock.vue'
import AuthorLine from '~/components/content/AuthorLine.vue'
import ContentMenu from '~/components/content/ContentMenu.vue'

const id = useRouteId()
const { t } = useI18n()
const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const route = useRoute()
const localePath = useLocalePath()
const { pollApi } = useApi()
const { formatDateTime, timeLeft } = useFormat()

const key = computed(() => ['poll', id.value, auth.user?.id])
const query = useQuery({ queryKey: key, queryFn: () => pollApi.get(id.value) })
useServerPrefetch(query)
const poll = computed(() => query.data.value)
const notFound = computed(
  () => query.error.value instanceof ApiError && query.error.value.status === 404
)

const selected = ref<number | null>(null)
const voting = ref(false)
const canVote = computed(
  () => !!poll.value && !poll.value.isEnded && poll.value.myOptionId === null
)
const maxCount = computed(() =>
  Math.max(0, ...(poll.value?.options.map((o) => o.ballotCount ?? 0) ?? []))
)
const pct = (n: number | null) =>
  poll.value?.ballotCount ? Math.round(((n ?? 0) / poll.value.ballotCount) * 100) : 0

const vote = async () => {
  if (!auth.isLoggedIn)
    return navigateTo({ path: localePath('/login'), query: { redirect: route.fullPath } })
  if (selected.value === null) return
  voting.value = true
  try {
    qc.setQueryData(key.value, await pollApi.vote(id.value, selected.value))
    qc.invalidateQueries({ queryKey: ['polls'] })
    ui.toast(t('poll.voted'))
  } catch (err) {
    ui.toastError(err)
    query.refetch()
  } finally {
    voting.value = false
  }
}

const remove = async () => {
  const ok = await ui.confirm({
    title: t('poll.deleteTitle'),
    message: t('poll.deleteMessage'),
    confirmText: t('common.delete'),
    danger: true
  })
  if (!ok) return
  try {
    await pollApi.remove(id.value)
    qc.invalidateQueries({ queryKey: ['polls'] })
    ui.toast(t('poll.deleted'))
    navigateTo(localePath('/community/polls'), { replace: true })
  } catch (err) {
    ui.toastError(err)
  }
}

usePageSeo(() => ({ title: poll.value?.title, description: poll.value?.description }))
</script>

<template>
  <div>
    <div class="container-page max-w-2xl py-8">
      <NuxtLinkLocale to="/community/polls" class="btn btn-ghost btn-sm mb-6 -ml-3"
        ><ArrowLeftIcon class="size-4" /> {{ t('poll.all') }}</NuxtLinkLocale
      >

      <StateBlock v-if="notFound" :title="t('poll.notFound')" />
      <StateBlock
        v-else-if="query.isError.value"
        kind="error"
        :title="t('photo.loadFailed')"
        @retry="query.refetch()"
      />
      <div v-else-if="!poll" class="h-96 animate-pulse rounded-2xl bg-paper-2" />

      <div v-else class="card p-6 sm:p-10">
        <div class="flex items-start justify-between gap-3">
          <AuthorLine :author="poll.author" :date="poll.createdAt" :size="40" />
          <button
            v-if="auth.canEdit(poll.author.id)"
            type="button"
            class="rounded-full p-2 text-muted hover:bg-rust-100 hover:text-rust-500"
            :aria-label="t('poll.remove')"
            @click="remove"
          >
            <TrashIcon class="size-5" />
          </button>
          <ContentMenu v-else target-type="poll" :target-id="poll.id" :author="poll.author" />
        </div>
        <h1 class="mt-6 text-2xl leading-snug font-black sm:text-3xl">{{ poll.title }}</h1>
        <p v-if="poll.description" class="mt-3 whitespace-pre-line text-ink-soft">
          {{ poll.description }}
        </p>
        <div class="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
          <span
            class="inline-flex items-center gap-1.5"
            :class="poll.isEnded ? '' : 'text-forest-600'"
          >
            <ClockIcon class="size-4" />
            {{
              poll.isEnded
                ? t('poll.endedAt', { date: formatDateTime(poll.endsAt) })
                : t('poll.endsAt', {
                    left: timeLeft(poll.endsAt),
                    date: formatDateTime(poll.endsAt)
                  })
            }}
          </span>
          <span class="inline-flex items-center gap-1.5"
            ><UsersIcon class="size-4" />
            {{ t('poll.participants', { n: poll.ballotCount }) }}</span
          >
        </div>

        <fieldset v-if="canVote" class="mt-8 space-y-3">
          <legend class="sr-only">{{ t('poll.options') }}</legend>
          <label
            v-for="o in poll.options"
            :key="o.id"
            class="flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3.5 transition"
            :class="
              selected === o.id
                ? 'border-forest-600 bg-forest-100/50'
                : 'border-line hover:border-forest-300'
            "
          >
            <input
              v-model="selected"
              type="radio"
              name="option"
              :value="o.id"
              class="size-4 accent-forest-700"
            />
            <span class="font-medium">{{ o.text }}</span>
          </label>
          <div class="flex items-center justify-between gap-4 pt-3">
            <p class="flex items-center gap-1.5 text-xs text-muted">
              <LockClosedIcon class="size-4 shrink-0" /> {{ t('poll.lockHint') }}
            </p>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="selected === null || voting"
              @click="vote"
            >
              {{
                auth.isLoggedIn
                  ? voting
                    ? t('poll.voting')
                    : t('poll.vote')
                  : t('poll.signInToVote')
              }}
            </button>
          </div>
        </fieldset>

        <ul v-else class="mt-8 space-y-3">
          <li
            v-for="o in poll.options"
            :key="o.id"
            class="relative overflow-hidden rounded-xl border border-line px-4 py-3.5"
          >
            <span
              class="absolute inset-y-0 left-0 transition-all duration-700"
              :class="
                (o.ballotCount ?? 0) === maxCount && maxCount > 0
                  ? 'bg-ochre-100'
                  : 'bg-forest-100/60'
              "
              :style="{ width: poll.showResults ? `${pct(o.ballotCount)}%` : '0%' }"
            />
            <span class="relative flex items-center justify-between gap-3">
              <span class="flex items-center gap-2 font-medium"
                ><CheckCircleIcon
                  v-if="o.id === poll.myOptionId"
                  class="size-5 text-forest-600"
                />{{ o.text }}</span
              >
              <span v-if="poll.showResults" class="shrink-0 text-sm"
                ><b>{{ pct(o.ballotCount) }}%</b>
                <span class="text-muted"
                  >· {{ t('poll.votes', { n: o.ballotCount ?? 0 }) }}</span
                ></span
              >
            </span>
          </li>
          <p v-if="poll.myOptionId" class="pt-2 text-center text-sm text-forest-600">
            {{ t('poll.alreadyVoted') }}
          </p>
        </ul>
      </div>
    </div>
  </div>
</template>
