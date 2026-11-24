import { computed } from 'vue'


/**
 * Two-way binds list filters (page, q, tag, sort…) to the URL query string, so
 * filtered views are shareable and survive back/forward navigation.
 * Changing any filter other than `page` resets to page 1.
 */
export const useRouteQuery = <T extends Record<string, string | number>>(defaults: T) => {
  const route = useRoute()
  const router = useRouter()

  const state = computed<T>(() => {
    const out = { ...defaults }
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const raw = route.query[key as string]
      if (typeof raw !== 'string' || raw === '') continue
      const def = defaults[key]
      out[key] = (typeof def === 'number' ? Number(raw) || def : raw) as T[keyof T]
    }
    return out
  })

  const set = (patch: Partial<T>) => {
    const next: Record<string, string> = {}
    const merged = { ...state.value, ...patch }
    if (!('page' in patch) && 'page' in defaults) (merged as Record<string, unknown>).page = defaults.page
    for (const [k, v] of Object.entries(merged)) {
      if (v !== defaults[k] && v !== '' && v !== undefined) next[k] = String(v)
    }
    router.replace({ query: next })
    if ('page' in patch) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return { state, set }
}
