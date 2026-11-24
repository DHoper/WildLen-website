<script setup lang="ts">
import { computed } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import ChallengeCard from '~/components/challenge/ChallengeCard.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import PageHeader from '~/components/ui/PageHeader.vue'
import { ArrowLeftIcon } from '@heroicons/vue/24/outline'
import type { ChallengePhase } from '~/api'

const { t } = useI18n()
const { challengeApi } = useApi()
const challenges = useQuery({ queryKey: ['challenges'], queryFn: challengeApi.list })
useServerPrefetch(challenges)

const GROUPS: { key: string; phases: ChallengePhase[] }[] = [
  { key: 'active', phases: ['open', 'voting'] },
  { key: 'upcoming', phases: ['upcoming'] },
  { key: 'past', phases: ['ended'] }
]
const grouped = computed(() =>
  GROUPS.map((g) => ({
    ...g,
    items: (challenges.data.value ?? []).filter((c) => g.phases.includes(c.phase))
  })).filter((g) => g.items.length)
)

usePageSeo(() => ({ title: t('challenge.title'), description: t('challenge.desc') }))
</script>

<template>
  <div>
    <PageHeader
      :eyebrow="t('gallery.activities')"
      :title="t('challenge.title')"
      :description="t('challenge.desc')"
    >
      <template #actions>
        <NuxtLinkLocale to="/gallery" class="btn btn-outline"
          ><ArrowLeftIcon class="size-4" /> {{ t('gallery.title') }}</NuxtLinkLocale
        >
      </template>
    </PageHeader>
    <div class="container-page py-8">
      <section>
        <dl
          class="grid divide-y divide-line rounded-xl border border-line bg-white text-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        >
          <div v-for="step in ['enter', 'vote', 'results']" :key="step" class="p-4">
            <dt class="font-semibold">{{ t(`challenge.how.${step}.title`) }}</dt>
            <dd class="mt-1 text-ink-soft">{{ t(`challenge.how.${step}.text`) }}</dd>
          </div>
        </dl>
      </section>

      <StateBlock
        v-if="challenges.isError.value"
        class="mt-10"
        kind="error"
        :title="t('challenge.loadFailed')"
        @retry="challenges.refetch()"
      />
      <div
        v-else-if="challenges.isPending.value"
        class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        <div
          v-for="i in 3"
          :key="i"
          class="h-80 animate-pulse rounded-[var(--radius-card)] bg-paper-2"
        />
      </div>
      <section v-for="g in grouped" :key="g.key" class="mt-12">
        <h2 class="mb-5 text-xl font-bold">{{ t(`challenge.groups.${g.key}`) }}</h2>
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <ChallengeCard v-for="c in g.items" :key="c.id" :challenge="c" />
        </div>
      </section>
    </div>
  </div>
</template>
