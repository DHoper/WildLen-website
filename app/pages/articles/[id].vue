<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { ArrowLeftIcon, EyeIcon, ClockIcon, LinkIcon, LanguageIcon } from '@heroicons/vue/24/outline'
import { ApiError, type Locale } from '~/api'
import TagChip from '~/components/ui/TagChip.vue'
import StateBlock from '~/components/ui/StateBlock.vue'
import LikeButton from '~/components/content/LikeButton.vue'
import BookmarkButton from '~/components/content/BookmarkButton.vue'
import CommentSection from '~/components/content/CommentSection.vue'
import RichContent from '~/components/content/RichContent.vue'
import ArticleCard from '~/components/content/ArticleCard.vue'
import { sized } from '~/utils/image'
import { readingMinutes } from '~/utils/delta'

definePageMeta({ overlayHeader: true })

const id = useRouteId()
const { t, locale } = useI18n()
const ui = useUiStore()
const { articleApi } = useApi()
const { compact, formatDate } = useFormat()

const query = useQuery({ queryKey: computed(() => ['article', id.value]), queryFn: () => articleApi.get(id.value) })
useServerPrefetch(query)
const article = computed(() => query.data.value)
useRecordView('articles', id)

const notFound = computed(() => query.error.value instanceof ApiError && query.error.value.status === 404)

// Translations: the language switcher jumps to the other-language version when there is one.
const setI18nParams = useSetI18nParams()
watchEffect(() => {
  const a = article.value
  if (!a) return
  const params: Record<string, { id: string }> = { [a.locale ?? 'zh-TW']: { id: String(a.id) } }
  for (const tr of a.translations ?? []) params[tr.locale] = { id: String(tr.id) }
  setI18nParams(params)
})
const contentLang = computed(() => article.value?.locale ?? 'zh-TW')
/** Shown when the article is not in the UI language. */
const otherLanguage = computed(() => (article.value && contentLang.value !== locale.value ? article.value.translations?.find((tr) => tr.locale === locale.value) ?? null : null))
const untranslated = computed(() => !!article.value && contentLang.value !== locale.value && !otherLanguage.value)

const firstTag = computed(() => article.value?.tags[0])
const related = useQuery({
  queryKey: computed(() => ['articles', 'related', firstTag.value, locale.value]),
  queryFn: () => articleApi.list({ tag: firstTag.value, pageSize: 4, locale: locale.value as Locale }),
  enabled: computed(() => import.meta.client && !!firstTag.value)
})
const relatedItems = computed(() => (related.data.value?.items ?? []).filter((a) => a.id !== id.value).slice(0, 3))

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href)
    ui.toast(t('common.linkCopied'))
  } catch {
    ui.toast(t('common.copyFailed'), 'error')
  }
}

usePageSeo(() => ({ title: article.value?.title, description: article.value?.subtitle, image: article.value?.coverImageUrl, type: 'article' }))
</script>

<template>
  <div>
    <StateBlock v-if="notFound" class="pt-32" :title="t('articles.notFound')" :message="t('articles.notFoundHint')">
      <NuxtLinkLocale to="/articles" class="btn btn-primary">{{ t('articles.backToList') }}</NuxtLinkLocale>
    </StateBlock>
    <StateBlock v-else-if="query.isError.value" class="pt-32" kind="error" :title="t('articles.loadFailed')" @retry="query.refetch()" />
    <div v-else-if="!article" class="h-[70vh] animate-pulse bg-forest-900" />

    <article v-else>
      <header class="relative flex min-h-[78vh] items-end overflow-hidden bg-forest-950 text-white">
        <img :src="sized(article.coverImageUrl, 2000)" :alt="article.title" class="absolute inset-0 size-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/50 to-forest-950/20" />
        <div class="container-page relative max-w-4xl animate-fade-up pt-32 pb-14">
          <NuxtLinkLocale to="/articles" class="mb-8 inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white"><ArrowLeftIcon class="size-4" /> {{ t('articles.all') }}</NuxtLinkLocale>
          <div class="flex flex-wrap gap-2">
            <NuxtLinkLocale v-for="tag in article.tags" :key="tag" :to="{ path: '/articles', query: { tag } }"><TagChip :tag="tag" light /></NuxtLinkLocale>
          </div>
          <h1 :lang="contentLang" class="mt-5 text-4xl leading-tight font-black text-balance sm:text-5xl lg:text-6xl">{{ article.title }}</h1>
          <p v-if="article.subtitle" class="mt-5 max-w-2xl text-lg text-white/80 sm:text-xl">{{ article.subtitle }}</p>
          <div class="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
            <span>{{ formatDate(article.publishedAt ?? article.createdAt) }}</span>
            <span class="inline-flex items-center gap-1.5"><ClockIcon class="size-4" />{{ t('articles.minutes', { n: readingMinutes(article.content) }) }}</span>
            <span class="inline-flex items-center gap-1.5"><EyeIcon class="size-4" />{{ t('articles.reads', { n: compact(article.viewCount) }) }}</span>
          </div>
        </div>
      </header>

      <div class="container-page max-w-3xl py-14">
        <NuxtLinkLocale v-if="otherLanguage" :to="`/articles/${otherLanguage.id}`" class="mb-10 flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm hover:border-forest-300">
          <LanguageIcon class="size-5 shrink-0 text-forest-600" />
          <span class="flex-1">{{ t('articles.availableIn') }} <span class="font-medium">{{ otherLanguage.title }}</span></span>
          <span class="font-medium text-forest-600">{{ t('articles.readTranslation') }} →</span>
        </NuxtLinkLocale>
        <p v-else-if="untranslated" class="mb-10 flex items-center gap-3 rounded-xl bg-paper-2/70 px-4 py-3 text-sm text-ink-soft">
          <LanguageIcon class="size-5 shrink-0" />{{ t('articles.onlyIn', { lang: t(`languages.${contentLang}`) }) }}
        </p>
        <RichContent :delta="article.content" :lang="contentLang" />
        <div class="mt-14 flex flex-wrap items-center gap-3 border-y border-line py-6">
          <LikeButton :id="article.id" kind="articles" :liked="article.likedByMe" :count="article.likeCount" />
          <BookmarkButton :id="article.id" kind="articles" :saved="article.bookmarkedByMe" />
          <span class="hidden text-sm text-muted sm:inline">{{ t('articles.liked') }}</span>
          <button type="button" class="btn btn-ghost btn-sm ml-auto" @click="copyLink"><LinkIcon class="size-4" /> {{ t('common.copyLink') }}</button>
        </div>
        <CommentSection :id="article.id" class="mt-12" kind="articles" />
      </div>

      <section v-if="relatedItems.length" class="border-t border-line bg-paper-2/50 py-16">
        <div class="container-page">
          <h2 class="mb-8 text-2xl font-black">{{ t('articles.related') }}</h2>
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <ArticleCard v-for="a in relatedItems" :key="a.id" :article="a" />
          </div>
        </div>
      </section>
    </article>
  </div>
</template>
