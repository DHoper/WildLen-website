<script setup lang="ts">
import PhotoForm from '~/components/form/PhotoForm.vue'

definePageMeta({ middleware: 'auth' })
const { t } = useI18n()
useHead({ title: () => t('photoForm.titleNew'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <PhotoForm />
</template>
