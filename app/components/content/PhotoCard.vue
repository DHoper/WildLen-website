<script setup lang="ts">
import { HeartIcon, MapPinIcon } from '@heroicons/vue/24/solid'
import type { PhotoSummary } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import QualityBadge from './QualityBadge.vue'
import { sized } from '~/utils/image'
import SourceCredit from '~/components/photo/SourceCredit.vue'

/**
 * `critique`: show the critique count. Only community-confirmed records get a quality badge.
 * `variant="wall"`: the photo wall, for looking at photographs — no badges or counts; the species
 * and photographer appear on hover (and as a quiet caption on touch screens).
 */
withDefaults(
  defineProps<{
    photo: PhotoSummary
    critique?: boolean
    toAnchor?: string
    variant?: 'card' | 'wall'
  }>(),
  { variant: 'card' }
)
const { t } = useI18n()
const { speciesName, authorName } = useFormat()
</script>

<template>
  <NuxtLinkLocale v-if="variant === 'wall'" :to="`/gallery/${photo.id}`" class="group block">
    <figure class="relative overflow-hidden rounded-sm bg-paper-2">
      <img
        v-if="photo.cover"
        :src="sized(photo.cover.url, 1000)"
        :alt="photo.species ? `${speciesName(photo.species)} — ${photo.title}` : photo.title"
        loading="lazy"
        class="w-full object-cover transition duration-[1200ms] ease-out group-hover:scale-[1.03]"
        :class="photo.cover.width ? '' : 'min-h-48'"
        :style="
          photo.cover.width && photo.cover.height
            ? { aspectRatio: `${photo.cover.width} / ${photo.cover.height}` }
            : undefined
        "
      />
      <figcaption
        class="pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-black/60 via-transparent to-transparent p-5 text-white opacity-0 transition duration-500 group-hover:opacity-100 sm:flex"
      >
        <p class="font-serif text-lg leading-snug">
          {{ photo.species ? speciesName(photo.species) : photo.title }}
        </p>
        <p class="mt-1 text-xs tracking-wide text-white/75">
          {{ photo.sourceName ? photo.sourceAuthor : authorName(photo.author) }}
        </p>
      </figcaption>
    </figure>
    <p class="mt-2 flex items-baseline justify-between gap-3 text-xs text-muted sm:hidden">
      <span class="truncate font-serif text-sm text-ink">{{
        photo.species ? speciesName(photo.species) : photo.title
      }}</span>
      <span class="shrink-0">{{
        photo.sourceName ? photo.sourceAuthor : authorName(photo.author)
      }}</span>
    </p>
  </NuxtLinkLocale>

  <NuxtLinkLocale
    v-else
    :to="`/gallery/${photo.id}${toAnchor ? '#' + toAnchor : ''}`"
    class="group relative block overflow-hidden rounded-[var(--radius-card)] bg-paper-2 shadow-[var(--shadow-card)]"
  >
    <img
      v-if="photo.cover"
      :src="sized(photo.cover.url, 700)"
      :alt="photo.species ? `${speciesName(photo.species)} — ${photo.title}` : photo.title"
      loading="lazy"
      class="w-full object-cover transition duration-700 group-hover:scale-105"
      :class="photo.cover.width ? '' : 'min-h-40'"
      :style="
        photo.cover.width && photo.cover.height
          ? { aspectRatio: `${photo.cover.width} / ${photo.cover.height}` }
          : undefined
      "
    />
    <span
      v-if="photo.sourceName && photo.quality === 'CONFIRMED'"
      class="absolute top-3 left-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur"
      >{{ t('source.researchGradeShort') }}</span
    >
    <QualityBadge
      v-else-if="photo.quality === 'CONFIRMED'"
      :quality="photo.quality"
      light
      class="absolute top-3 left-3"
    />
    <span
      v-if="critique"
      class="absolute top-3 right-3 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur"
      >{{
        photo.critiqueCount
          ? t('critique.count', { n: photo.critiqueCount })
          : t('critique.awaiting')
      }}</span
    >
    <div
      class="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/10 to-transparent p-4 text-white transition duration-300 sm:opacity-0 sm:group-hover:opacity-100"
    >
      <p v-if="photo.species" class="mb-1 text-[11px] font-medium tracking-wider text-ochre-300">
        {{ speciesName(photo.species) }}
      </p>
      <h3 class="font-serif text-base leading-snug font-bold sm:text-lg">{{ photo.title }}</h3>
      <p class="mt-1 flex items-center gap-1 text-xs text-white/80">
        <MapPinIcon class="size-3.5 shrink-0" />
        <span class="truncate">{{ photo.locationName }}</span>
      </p>
      <div class="mt-3 flex items-center gap-2 text-xs">
        <SourceCredit v-if="photo.sourceName" :photo="photo" variant="card" class="min-w-0" />
        <template v-else>
          <UserAvatar
            :index="photo.author.avatarIndex"
            :src="photo.author.avatarUrl"
            :name="photo.author.username"
            :size="22"
          />
          <span class="truncate">{{ photo.author.username }}</span>
        </template>
        <span class="ml-auto inline-flex items-center gap-1"
          ><HeartIcon class="size-3.5 text-ochre-300" />{{ photo.likeCount }}</span
        >
      </div>
    </div>
  </NuxtLinkLocale>
</template>
