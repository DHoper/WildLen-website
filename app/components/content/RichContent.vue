<script setup lang="ts">
import { computed } from 'vue'
import type { Delta } from '@/api'
import { deltaToHtml } from '@/utils/delta'

const props = defineProps<{ delta: Delta }>()
// deltaToHtml escapes all text and allow-lists formats/URLs, so v-html is safe here.
const html = computed(() => deltaToHtml(props.delta))
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div class="prose-wild" v-html="html" />
</template>
