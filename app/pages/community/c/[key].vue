<script setup lang="ts">
import ForumIndex from '~/components/forum/ForumIndex.vue'

const route = useRoute()
const key = computed(() => String(route.params.key))
</script>

<template>
  <ForumIndex :key="key" :category="key" />
</template>
