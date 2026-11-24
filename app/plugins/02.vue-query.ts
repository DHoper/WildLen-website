import { QueryClient, VueQueryPlugin, dehydrate, hydrate, type DehydratedState } from '@tanstack/vue-query'
import { ApiError } from '~/api'

/**
 * TanStack Query with SSR: pages prefetch on the server (`onServerPrefetch` +
 * `query.suspense()`), the cache is serialized into the payload and hydrated in the
 * browser, so the first render needs no extra requests.
 */
export default defineNuxtPlugin(async (nuxtApp) => {
  const state = useState<DehydratedState | null>('vue-query', () => null)

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Keep server-rendered errors (e.g. 404) instead of refetching them during hydration.
        retryOnMount: false,
        retry: (count, err) => count < 2 && !(err instanceof ApiError && err.status >= 400 && err.status < 500)
      }
    }
  })
  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient })

  if (import.meta.server) {
    // The tag catalogue labels chips on almost every page — always render it server-side.
    const { metaApi } = nuxtApp.$api as import('~/api').Api
    await queryClient.prefetchQuery({ queryKey: ['meta', 'tags'], queryFn: metaApi.tags, staleTime: Infinity }).catch(() => undefined)
    nuxtApp.hooks.hook('app:rendered', () => {
      // Include failed queries too (their ApiError is serialized by plugins/00.payload.ts).
      state.value = dehydrate(queryClient, { shouldDehydrateQuery: (q) => q.state.status !== 'pending' })
    })
  }
  if (import.meta.client) {
    nuxtApp.hooks.hook('app:created', () => {
      if (state.value) hydrate(queryClient, state.value)
    })
  }
})
