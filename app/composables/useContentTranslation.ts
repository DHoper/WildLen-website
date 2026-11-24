import { useQuery } from '@tanstack/vue-query'
import type { Locale } from '~/api'

/** Rough language guess for user content: CJK-heavy text is Chinese, otherwise English. */
export const guessLocale = (text: string): Locale => {
  const cjk = (text.match(/[㐀-鿿豈-﫿]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length
  // A CJK character carries roughly a word's worth of meaning; weigh it accordingly.
  return cjk * 4 >= latin ? 'zh-TW' : 'en'
}

/** Optional server features (translation, Google sign-in), fetched once per session. */
export const useServerFeatures = () => {
  const { metaApi } = useApi()
  return useQuery({ queryKey: ['meta', 'config'], queryFn: metaApi.config, staleTime: Infinity, enabled: import.meta.client })
}

/** Whether `texts` are in another language than the UI and translation is available. */
export const useContentTranslation = () => {
  const { locale } = useI18n()
  const features = useServerFeatures()
  const { translateApi } = useApi()
  const enabled = computed(() => !!features.data.value?.translate)
  const isForeign = (texts: string[]) => {
    const sample = texts.join(' ').trim()
    return !!sample && guessLocale(sample) !== locale.value
  }
  const translate = (texts: string[]) => translateApi.translate(texts, locale.value as Locale)
  return { enabled, isForeign, translate, locale }
}
