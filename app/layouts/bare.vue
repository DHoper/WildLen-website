<script setup lang="ts">
import AppHeader from '~/components/layout/AppHeader.vue'
</script>

<!-- Full-height tools (explore map): header only, no footer. -->
<template>
  <div class="flex min-h-dvh flex-col">
    <AppHeader :overlay="false" />
    <main id="main" class="flex-1">
      <slot />
    </main>
  </div>
</template>
