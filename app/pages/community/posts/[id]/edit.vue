<script setup lang="ts">
import PostForm from '~/components/form/PostForm.vue'

definePageMeta({ middleware: 'auth' })
const id = useRouteId()
const { t } = useI18n()
useHead({ title: () => t('postForm.titleEdit'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <PostForm :id="id" />
</template>
