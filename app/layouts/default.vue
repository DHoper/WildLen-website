<script setup lang="ts">
import AppHeader from '~/components/layout/AppHeader.vue'
import AppFooter from '~/components/layout/AppFooter.vue'
import VerifyBanner from '~/components/layout/VerifyBanner.vue'

const route = useRoute()
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <AppHeader :overlay="!!route.meta.overlayHeader" />
    <VerifyBanner v-if="!route.meta.overlayHeader" />
    <main id="main" class="flex-1">
      <slot />
    </main>
    <AppFooter />
  </div>
</template>
