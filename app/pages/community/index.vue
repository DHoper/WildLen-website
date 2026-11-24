<script setup lang="ts">
import ForumIndex from '~/components/forum/ForumIndex.vue'

// v1/v2 link compatibility: ?tab=polls → the polls page.
const route = useRoute()
if (route.query.tab === 'polls')
  await navigateTo(useLocalePath()('/community/polls'), { redirectCode: 301 })
</script>

<template>
  <ForumIndex />
</template>
