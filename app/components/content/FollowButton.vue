<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'

/** Follow / unfollow a user (optimistic). Hidden for yourself. */
const props = defineProps<{ userId: number; following?: boolean; size?: 'sm' | 'md' }>()
const emit = defineEmits<{ change: [following: boolean, followerCount: number] }>()

const auth = useAuthStore()
const ui = useUiStore()
const qc = useQueryClient()
const { userApi } = useApi()
const { t } = useI18n()
const requireAuth = useRequireAuth()

const state = ref(!!props.following)
watch(() => props.following, (v) => (state.value = !!v))
const busy = ref(false)
const hover = ref(false)

const toggle = async () => {
  if (!requireAuth(t('follow.signIn')) || busy.value) return
  busy.value = true
  const prev = state.value
  state.value = !prev
  try {
    const res = prev ? await userApi.unfollow(props.userId) : await userApi.follow(props.userId)
    state.value = res.following
    emit('change', res.following, res.followerCount)
    qc.invalidateQueries({ queryKey: ['feed'] })
  } catch (err) {
    state.value = prev
    ui.toastError(err)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button
    v-if="auth.user?.id !== userId"
    type="button"
    class="btn"
    :class="[size === 'sm' ? 'btn-sm' : '', state ? (hover ? 'btn-outline text-rust-500' : 'btn-outline') : 'btn-primary']"
    :aria-pressed="state"
    :disabled="busy"
    @mouseenter="hover = true"
    @mouseleave="hover = false"
    @click="toggle"
  >
    {{ state ? (hover ? t('follow.unfollow') : t('follow.following')) : t('follow.follow') }}
  </button>
</template>
