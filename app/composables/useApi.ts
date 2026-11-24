import type { Ref } from 'vue'
import { ApiError, type Api } from '~/api'

/** The API client for the current request / app. */
export const useApi = (): Api => useNuxtApp().$api as Api

interface Prefetchable {
  suspense: () => Promise<unknown>
  error?: Ref<unknown>
}

/**
 * Prefetch queries during SSR so the HTML contains data. Failures don't throw —
 * the query keeps its error state and the page renders its error UI — but a 404
 * from the API becomes the page's HTTP status, so crawlers don't index it.
 */
export const useServerPrefetch = (...queries: Prefetchable[]) => {
  const event = import.meta.server ? useRequestEvent() : undefined
  onServerPrefetch(async () => {
    await Promise.allSettled(queries.map((q) => q.suspense()))
    const notFound = queries.some((q) => {
      const err = q.error?.value
      return err instanceof ApiError && err.status === 404
    })
    if (notFound && event) setResponseStatus(event, 404)
  })
}
