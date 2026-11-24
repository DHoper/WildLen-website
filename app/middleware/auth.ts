/** Pages that require sign-in: `definePageMeta({ middleware: 'auth' })`. */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  await auth.restore()
  if (!auth.isLoggedIn) {
    const localePath = useLocalePath()
    return navigateTo({ path: localePath('/login'), query: { redirect: to.fullPath } })
  }
})
