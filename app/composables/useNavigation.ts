import type { Ref } from 'vue'

/** "Back" that stays inside the app: falls back to `fallback` when the page was opened directly. */
export const useBack = (fallback: string) => {
  const router = useRouter()
  const localePath = useLocalePath()
  return () => {
    if (import.meta.client && window.history.state?.back) router.back()
    else navigateTo(localePath(fallback))
  }
}

/** Confirms before leaving a form with unsaved changes (in-app navigation and tab close). */
export const useLeaveGuard = (dirty: Ref<boolean>) => {
  const ui = useUiStore()
  const { t } = useI18n()

  onBeforeRouteLeave(async () => {
    if (!dirty.value) return true
    return ui.confirm({ title: t('leave.title'), message: t('leave.message'), confirmText: t('common.leave'), danger: true })
  })

  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (dirty.value) e.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))
}

/** Title, description and social preview for a page (works during SSR). */
export const usePageSeo = (
  input: () => { title?: string | null; description?: string | null; image?: string | null; type?: 'website' | 'article' }
) => {
  useHead({ title: () => input().title ?? undefined })
  useSeoMeta({
    ogTitle: () => input().title ?? undefined,
    description: () => input().description ?? undefined,
    ogDescription: () => input().description ?? undefined,
    ogImage: () => input().image ?? undefined,
    ogType: () => input().type ?? 'website'
  })
}

/** navigateTo() for a non-localized path. */
export const useLocaleNavigate = () => {
  const localePath = useLocalePath()
  return (path: string, opts?: { replace?: boolean; query?: Record<string, string> }) =>
    navigateTo({ path: localePath(path), query: opts?.query }, { replace: opts?.replace })
}
