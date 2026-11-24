/** Pages only for signed-out visitors (login / register). */
export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuthStore()
  await auth.restore()
  if (auth.isLoggedIn) return navigateTo(useLocalePath()('/'))
})
