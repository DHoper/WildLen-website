<script setup lang="ts">
import type { Author } from '~/api'
import UserAvatar from '~/components/ui/UserAvatar.vue'

withDefaults(defineProps<{ users: Author[]; max?: number; size?: number }>(), { max: 5, size: 26 })
</script>

<template>
  <div class="flex -space-x-1.5">
    <UserAvatar v-for="u in users.slice(0, max)" :key="u.id" :index="u.avatarIndex" :src="u.avatarUrl" :size="size" :name="u.username" class="ring-2! ring-white!" :title="u.username" />
  </div>
</template>
