<script setup lang="ts">
import { CheckCircleIcon } from '@heroicons/vue/20/solid'
import type { UserIdentifications } from '~/api'
import { sized } from '~/utils/image'

/** Identifications a member has made: how many, how many match the record now, and the latest ones. */
defineProps<{ data: UserIdentifications }>()
const { t } = useI18n()
const { formatDate, speciesName } = useFormat()
</script>

<template>
  <div>
    <dl class="flex flex-wrap gap-x-10 gap-y-3">
      <div><dd class="font-serif text-3xl font-black tabular-nums">{{ data.total }}</dd><dt class="text-xs text-muted">{{ t('profile.ids.total') }}</dt></div>
      <div><dd class="font-serif text-3xl font-black tabular-nums">{{ data.agreeing }}</dd><dt class="text-xs text-muted">{{ t('profile.ids.agreeing') }}</dt></div>
    </dl>
    <p class="mt-2 max-w-2xl text-xs text-muted">{{ t('profile.ids.hint') }}</p>

    <h3 class="mt-8 mb-3 text-sm font-semibold">{{ t('profile.ids.recent') }}</h3>
    <ul class="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      <li v-for="i in data.items" :key="i.id">
        <NuxtLinkLocale :to="`/gallery/${i.photo.id}`" class="flex items-center gap-4 p-3 transition hover:bg-paper-2/50 sm:p-4">
          <img :src="sized(i.photo.cover?.url, 200)" alt="" loading="lazy" class="size-14 shrink-0 rounded-lg bg-paper-2 object-cover sm:size-16" />
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium">{{ speciesName(i.species) }} <span class="text-xs font-normal text-muted italic">{{ i.species.scientificName }}</span></p>
            <p class="truncate text-xs text-muted">{{ i.photo.title }}</p>
            <p v-if="i.comment" class="mt-1 line-clamp-1 text-sm text-ink-soft">{{ i.comment }}</p>
          </div>
          <div class="flex shrink-0 flex-col items-end gap-1 text-xs">
            <span v-if="i.agrees" class="inline-flex items-center gap-1 text-forest-600"><CheckCircleIcon class="size-4" />{{ t('profile.ids.matches') }}</span>
            <span v-else class="text-muted">{{ t('profile.ids.differs') }}</span>
            <span class="text-muted">{{ formatDate(i.createdAt) }}</span>
          </div>
        </NuxtLinkLocale>
      </li>
    </ul>
  </div>
</template>
