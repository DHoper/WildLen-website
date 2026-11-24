<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Bars3Icon,
  XMarkIcon,
  PlusIcon,
  CameraIcon,
  ChatBubbleLeftRightIcon,
  ChartBarIcon,
  UserCircleIcon,
  Cog6ToothIcon,
  BookmarkIcon,
  RssIcon,
  ArrowRightStartOnRectangleIcon,
  MapIcon,
  BookOpenIcon
} from '@heroicons/vue/24/outline'
import Logo from '~/components/ui/Logo.vue'
import UserAvatar from '~/components/ui/UserAvatar.vue'
import NotificationBell from './NotificationBell.vue'
import LocaleSwitcher from './LocaleSwitcher.vue'

const props = defineProps<{ overlay: boolean }>()

const auth = useAuthStore()
const ui = useUiStore()
const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()

const nav = computed(() => [
  { to: '/articles', label: t('nav.articles') },
  { to: '/explore', label: t('nav.explore') },
  { to: '/species', label: t('nav.species') },
  { to: '/gallery', label: t('nav.gallery') },
  { to: '/community', label: t('nav.community') }
])

const createActions = computed(() => [
  { to: '/outings/new', label: t('nav.shareMenu.outing'), hint: t('nav.shareMenu.outingHint'), icon: BookOpenIcon },
  { to: '/gallery/new', label: t('nav.shareMenu.photo'), hint: t('nav.shareMenu.photoHint'), icon: CameraIcon },
  { to: '/trips/new', label: t('nav.shareMenu.trip'), hint: t('nav.shareMenu.tripHint'), icon: MapIcon },
  { to: '/community/posts/new', label: t('nav.shareMenu.post'), hint: t('nav.shareMenu.postHint'), icon: ChatBubbleLeftRightIcon },
  { to: '/community/polls/new', label: t('nav.shareMenu.poll'), hint: t('nav.shareMenu.pollHint'), icon: ChartBarIcon }
])

// Transparent over hero images until the page scrolls.
const scrolled = ref(false)
const onScroll = () => (scrolled.value = window.scrollY > 24)
onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))
const transparent = computed(() => props.overlay && !scrolled.value)

const mobileOpen = ref(false)
const createOpen = ref(false)
const userOpen = ref(false)
const createEl = ref<HTMLElement | null>(null)
const userEl = ref<HTMLElement | null>(null)
useClickOutside(createEl, () => (createOpen.value = false))
useClickOutside(userEl, () => (userOpen.value = false))

watch(
  () => route.fullPath,
  () => (mobileOpen.value = createOpen.value = userOpen.value = false)
)
watch(mobileOpen, (open) => import.meta.client && document.body.classList.toggle('overflow-hidden', open))

// Sections that live under another menu item: trips and the identify mode belong to the community.
const ALSO_UNDER: Record<string, string[]> = { '/community': ['/trips', '/gallery/identify'] }
const under = (p: string) => route.path === p || route.path.startsWith(`${p}/`)
const isActive = (to: string) => {
  const also = ALSO_UNDER[to] ?? []
  if (also.some((x) => under(localePath(x)))) return true
  // The photo wall is not active on pages that belong to the community.
  if (Object.values(ALSO_UNDER).flat().some((x) => under(localePath(x)))) return false
  return under(localePath(to))
}

const logout = async () => {
  await auth.logout()
  ui.toast(t('nav.signedOut'), 'info')
  if (route.meta.middleware === 'auth') navigateTo(localePath('/'))
}
</script>

<template>
  <header
    class="z-40 transition-colors duration-300"
    :class="[
      overlay ? 'fixed inset-x-0 top-0' : 'sticky top-0',
      transparent ? 'bg-gradient-to-b from-black/50 to-transparent text-white' : 'border-b border-line/80 bg-paper/90 text-ink backdrop-blur-md'
    ]"
  >
    <div class="container-page flex h-16 items-center gap-6">
      <NuxtLinkLocale to="/" :aria-label="t('nav.home')">
        <Logo :light="transparent" size="sm" />
      </NuxtLinkLocale>

      <nav class="hidden items-center gap-1 lg:flex" :aria-label="t('nav.main')">
        <NuxtLinkLocale
          v-for="item in nav"
          :key="item.to"
          :to="item.to"
          class="relative rounded-full px-4 py-2 text-sm font-medium tracking-wide transition"
          :class="[
            isActive(item.to)
              ? transparent
                ? 'bg-white/20'
                : 'bg-forest-100 text-forest-800'
              : transparent
                ? 'text-white/85 hover:bg-white/10 hover:text-white'
                : 'text-ink-soft hover:bg-paper-2 hover:text-ink'
          ]"
        >
          {{ item.label }}
        </NuxtLinkLocale>
      </nav>

      <div class="ml-auto flex items-center gap-1.5">
        <LocaleSwitcher :light="transparent" class="hidden sm:inline-flex" />

        <template v-if="auth.user">
          <div ref="createEl" class="relative hidden sm:block">
            <button
              type="button"
              class="btn btn-sm"
              :class="transparent ? 'bg-white/90 text-ink hover:bg-white' : 'btn-primary'"
              :aria-expanded="createOpen"
              @click="createOpen = !createOpen"
            >
              <PlusIcon class="size-4" stroke-width="2.2" /> {{ t('nav.share') }}
            </button>
            <Transition name="pop">
              <div v-if="createOpen" class="card absolute right-0 mt-2 w-64 overflow-hidden p-1.5 text-ink">
                <NuxtLinkLocale v-for="a in createActions" :key="a.to" :to="a.to" class="flex items-start gap-3 rounded-lg px-3 py-2.5 transition hover:bg-paper">
                  <component :is="a.icon" class="mt-0.5 size-5 text-forest-600" />
                  <span>
                    <span class="block text-sm font-medium">{{ a.label }}</span>
                    <span class="block text-xs text-muted">{{ a.hint }}</span>
                  </span>
                </NuxtLinkLocale>
              </div>
            </Transition>
          </div>

          <NotificationBell :light="transparent" />

          <div ref="userEl" class="relative">
            <button
              type="button"
              class="rounded-full p-0.5 transition hover:ring-2 hover:ring-ochre-300"
              :aria-expanded="userOpen"
              :aria-label="t('nav.account')"
              @click="userOpen = !userOpen"
            >
              <UserAvatar :index="auth.user.avatarIndex" :src="auth.user.avatarUrl" :name="auth.user.username" :size="36" />
            </button>
            <Transition name="pop">
              <div v-if="userOpen" class="card absolute right-0 mt-2 w-60 overflow-hidden text-ink">
                <div class="border-b border-line px-4 py-3">
                  <p class="truncate font-medium">{{ auth.user.username }}</p>
                  <p class="truncate text-xs text-muted">{{ auth.user.email }}</p>
                </div>
                <div class="p-1.5 text-sm">
                  <NuxtLinkLocale :to="`/users/${auth.user.id}`" class="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-paper">
                    <UserCircleIcon class="size-5 text-muted" /> {{ t('nav.myPage') }}
                  </NuxtLinkLocale>
                  <NuxtLinkLocale to="/feed" class="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-paper">
                    <RssIcon class="size-5 text-muted" /> {{ t('nav.feed') }}
                  </NuxtLinkLocale>
                  <NuxtLinkLocale to="/bookmarks" class="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-paper">
                    <BookmarkIcon class="size-5 text-muted" /> {{ t('nav.bookmarks') }}
                  </NuxtLinkLocale>
                  <NuxtLinkLocale to="/settings" class="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-paper">
                    <Cog6ToothIcon class="size-5 text-muted" /> {{ t('nav.settings') }}
                  </NuxtLinkLocale>
                  <button type="button" class="flex w-full items-center gap-3 rounded-lg px-3 py-2 hover:bg-paper" @click="logout">
                    <ArrowRightStartOnRectangleIcon class="size-5 text-muted" /> {{ t('nav.signOut') }}
                  </button>
                </div>
              </div>
            </Transition>
          </div>
        </template>

        <template v-else>
          <NuxtLinkLocale
            :to="{ path: '/login', query: { redirect: route.fullPath } }"
            class="btn btn-sm hidden sm:inline-flex"
            :class="transparent ? 'text-white hover:bg-white/10' : 'btn-ghost'"
          >
            {{ t('nav.signIn') }}
          </NuxtLinkLocale>
          <NuxtLinkLocale to="/register" class="btn btn-sm" :class="transparent ? 'bg-white text-ink hover:bg-paper' : 'btn-primary'">
            {{ t('nav.signUp') }}
          </NuxtLinkLocale>
        </template>

        <button
          type="button"
          class="rounded-full p-2 lg:hidden"
          :class="transparent ? 'hover:bg-white/10' : 'hover:bg-paper-2'"
          :aria-label="t('nav.openMenu')"
          @click="mobileOpen = true"
        >
          <Bars3Icon class="size-6" />
        </button>
      </div>
    </div>

    <!-- Mobile drawer -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="mobileOpen" class="fixed inset-0 z-50 bg-forest-950/50 backdrop-blur-sm lg:hidden" @click="mobileOpen = false" />
      </Transition>
      <Transition name="drawer">
        <aside v-if="mobileOpen" class="fixed inset-y-0 right-0 z-50 flex w-[82%] max-w-sm flex-col overflow-y-auto bg-paper p-6 shadow-2xl lg:hidden" :aria-label="t('nav.mobileMenu')">
          <div class="mb-8 flex items-center justify-between">
            <Logo size="sm" />
            <button type="button" class="rounded-full p-2 hover:bg-paper-2" :aria-label="t('nav.closeMenu')" @click="mobileOpen = false">
              <XMarkIcon class="size-6" />
            </button>
          </div>
          <nav class="flex flex-col gap-1">
            <NuxtLinkLocale
              v-for="item in nav"
              :key="item.to"
              :to="item.to"
              class="rounded-xl px-4 py-3 font-serif text-lg"
              :class="isActive(item.to) ? 'bg-forest-800 text-paper' : 'hover:bg-paper-2'"
            >
              {{ item.label }}
            </NuxtLinkLocale>
          </nav>
          <div v-if="auth.user" class="mt-6 border-t border-line pt-6">
            <p class="eyebrow mb-3">{{ t('nav.share') }}</p>
            <NuxtLinkLocale v-for="a in createActions" :key="a.to" :to="a.to" class="flex items-center gap-3 rounded-xl px-4 py-2.5 hover:bg-paper-2">
              <component :is="a.icon" class="size-5 text-forest-600" /> {{ a.label }}
            </NuxtLinkLocale>
          </div>
          <div class="mt-auto space-y-2 pt-6">
            <LocaleSwitcher block />
            <NuxtLinkLocale v-if="!auth.user" to="/login" class="btn btn-outline w-full">{{ t('nav.signIn') }}</NuxtLinkLocale>
            <button v-else type="button" class="btn btn-outline w-full" @click="logout">{{ t('nav.signOut') }}</button>
          </div>
        </aside>
      </Transition>
    </Teleport>
  </header>
</template>

<style scoped>
.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.drawer-enter-active,
.drawer-leave-active {
  transition: transform 0.3s cubic-bezier(0.2, 0.7, 0.2, 1);
}
.drawer-enter-from,
.drawer-leave-to {
  transform: translateX(100%);
}
</style>
