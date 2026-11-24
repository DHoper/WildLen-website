import { createApi } from '~/api'
import { createHttp, type TokenPair } from '~/api/http'

/**
 * Provides `$api`, bound to this request's cookies and locale.
 *
 * Tokens live in cookies (not localStorage) so server-side rendering can fetch as
 * the signed-in user and render the same HTML the browser will hydrate.
 */
export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const secure = !import.meta.dev
  const access = useCookie<string | null>('wl_at', { sameSite: 'lax', secure, maxAge: 60 * 60 * 24 * 7, default: () => null })
  const refresh = useCookie<string | null>('wl_rt', { sameSite: 'lax', secure, maxAge: 60 * 60 * 24 * 30, default: () => null })

  const baseUrl = import.meta.server && config.apiBaseServer ? config.apiBaseServer : config.public.apiBase

  const http = createHttp({
    baseUrl,
    locale: () => (nuxtApp.$i18n as { locale: { value: string } }).locale.value,
    tokens: {
      get: (): TokenPair | null => (access.value ? { accessToken: access.value, refreshToken: refresh.value } : null),
      set: (t) => {
        access.value = t?.accessToken ?? null
        if (t === null || t.refreshToken !== undefined) refresh.value = t?.refreshToken ?? null
      }
    },
    onSessionExpired: () => {
      nuxtApp.runWithContext(() => useAuthStore().clearSession())
    }
  })

  return { provide: { api: createApi(http), tokens: { access, refresh } } }
})
