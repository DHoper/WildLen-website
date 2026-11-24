<script setup lang="ts">
import PostForm from '~/components/form/PostForm.vue'

definePageMeta({ middleware: 'auth' })
const { t } = useI18n()
useHead({ title: () => t('postForm.titleNew'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <PostForm />
</template>
