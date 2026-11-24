import { useQuery } from '@tanstack/vue-query'
import type { Locale, LocalizedText } from '~/api'

export interface Tag {
  key: string
  label: string
}
export interface TagGroupView {
  key: string
  label: string
  color: string
  tags: Tag[]
}

const pick = (v: string | LocalizedText, locale: string) =>
  typeof v === 'string' ? v : (v[locale as Locale] ?? v['zh-TW'])

/**
 * The shared tag catalogue, localized. Tags are stored as stable keys; older
 * backends used the Chinese label itself as the key — both shapes are supported.
 */
export const useTags = () => {
  const { metaApi } = useApi()
  const { locale } = useI18n()
  const query = useQuery({ queryKey: ['meta', 'tags'], queryFn: metaApi.tags, staleTime: Infinity })

  const groups = computed<TagGroupView[]>(() =>
    (query.data.value ?? []).map((g) => ({
      key: g.key,
      color: g.color,
      label: pick(g.label, locale.value),
      tags: g.tags.map((t) => (typeof t === 'string' ? { key: t, label: t } : { key: t.key, label: pick(t.label, locale.value) }))
    }))
  )

  const index = computed(() => {
    const map = new Map<string, { label: string; color: string }>()
    for (const g of groups.value) for (const t of g.tags) map.set(t.key, { label: t.label, color: g.color })
    return map
  })
  const labelOf = (key: string) => index.value.get(key)?.label ?? key
  const colorOf = (key: string) => index.value.get(key)?.color ?? '#7b7f78'

  return { groups, labelOf, colorOf, query }
}
