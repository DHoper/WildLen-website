import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { AuthResponse, CurrentUser, Locale, RegisterInput } from '~/api'

export const useAuthStore = defineStore('auth', () => {
  const nuxtApp = useNuxtApp()
  const api = useApi()
  const tokens = nuxtApp.$tokens as { access: Ref<string | null>; refresh: Ref<string | null> }

  const user = ref<CurrentUser | null>(null)
  const restored = ref(false)

  const isLoggedIn = computed(() => !!user.value)
  const isAdmin = computed(() => user.value?.role === 'ADMIN')
  /** Treat older backends that don't report verification as verified. */
  const needsVerification = computed(() => !!user.value && user.value.emailVerified === false)

  const setSession = (res: AuthResponse) => {
    tokens.access.value = res.accessToken ?? res.token ?? null
    tokens.refresh.value = res.refreshToken ?? null
    user.value = res.user
  }

  /** Local sign-out (no network). */
  const clearSession = () => {
    tokens.access.value = null
    tokens.refresh.value = null
    user.value = null
  }

  const logout = async () => {
    const rt = tokens.refresh.value
    clearSession()
    if (rt) await api.authApi.logout(rt).catch(() => undefined)
  }

  /** Loads the current user from the session cookie. Runs once per request / app. */
  const restore = async () => {
    if (restored.value) return
    restored.value = true
    if (!tokens.access.value && !tokens.refresh.value) return
    try {
      user.value = await api.authApi.me()
    } catch {
      clearSession()
    }
  }

  const login = async (email: string, password: string) => setSession(await api.authApi.login(email, password))
  const register = async (data: RegisterInput) => setSession(await api.authApi.register(data))
  /** Returns true when Google sign-in created a new account. */
  const loginWithGoogle = async (credential: string, locale?: Locale) => {
    const res = await api.authApi.google(credential, locale)
    setSession(res)
    return !!res.created
  }
  const refreshUser = async () => {
    user.value = await api.authApi.me()
  }
  const updateProfile = async (data: Parameters<typeof api.userApi.updateMe>[0]) => {
    user.value = await api.userApi.updateMe(data)
  }

  /** Whether the current user may edit content owned by `authorId`. */
  const canEdit = (authorId: number | undefined | null) =>
    !!user.value && (user.value.role === 'ADMIN' || user.value.id === authorId)

  return {
    user,
    restored,
    isLoggedIn,
    isAdmin,
    needsVerification,
    restore,
    login,
    register,
    loginWithGoogle,
    logout,
    clearSession,
    refreshUser,
    updateProfile,
    canEdit
  }
})
