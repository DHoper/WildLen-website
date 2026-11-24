/** Restores the session (on the server for SSR, or once in the browser for client-only navigation). */
export default defineNuxtPlugin(async () => {
  await useAuthStore().restore()
})
