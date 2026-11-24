<script setup lang="ts">
import {
  ChatBubbleLeftRightIcon,
  MagnifyingGlassCircleIcon,
  PencilSquareIcon,
  MapIcon,
  UsersIcon
} from '@heroicons/vue/24/outline'

/**
 * The community section: one heading and one row of sections, shared by every community list page.
 * Each section does one thing; nothing else is stacked beside it.
 */
export type CommunitySection = 'discuss' | 'identify' | 'critique' | 'trips' | 'members'
defineProps<{ active: CommunitySection; description?: string }>()
const { t } = useI18n()
const SECTIONS = [
  { key: 'discuss', to: '/community', icon: ChatBubbleLeftRightIcon },
  { key: 'identify', to: '/community/identify', icon: MagnifyingGlassCircleIcon },
  { key: 'critique', to: '/community/critique', icon: PencilSquareIcon },
  { key: 'trips', to: '/trips', icon: MapIcon },
  { key: 'members', to: '/community/members', icon: UsersIcon }
] as const
</script>

<template>
  <section class="border-b border-line/70 bg-paper-2/50">
    <div class="container-page pt-10 sm:pt-12">
      <div class="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div class="max-w-2xl">
          <p class="eyebrow">{{ t('communityHub.eyebrow') }}</p>
          <h1 class="mt-2 text-3xl font-black sm:text-4xl">
            {{ t(`communityHub.sections.${active}`) }}
          </h1>
          <p class="mt-2 text-ink-soft">
            {{ description ?? t(`communityHub.descriptions.${active}`) }}
          </p>
        </div>
        <div v-if="$slots.actions" class="flex shrink-0 flex-wrap gap-2">
          <slot name="actions" />
        </div>
      </div>
      <nav
        class="scrollbar-none -mx-4 mt-8 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:gap-2 sm:px-0"
        :aria-label="t('communityHub.eyebrow')"
      >
        <NuxtLinkLocale
          v-for="s in SECTIONS"
          :key="s.key"
          :to="s.to"
          class="relative flex shrink-0 items-center gap-2 px-3 pt-1 pb-3.5 text-sm font-medium transition-colors"
          :class="
            active === s.key
              ? 'text-ink after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-forest-700'
              : 'text-muted hover:text-ink'
          "
          :aria-current="active === s.key ? 'page' : undefined"
        >
          <component :is="s.icon" class="size-[18px]" />{{ t(`communityHub.sections.${s.key}`) }}
        </NuxtLinkLocale>
      </nav>
    </div>
  </section>
</template>
