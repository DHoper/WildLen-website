<script setup lang="ts">
import PhotoForm from '~/components/form/PhotoForm.vue'

definePageMeta({ middleware: 'auth' })
const id = useRouteId()
const { t } = useI18n()
useHead({ title: () => t('photoForm.titleEdit'), meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <PhotoForm :id="id" />
</template>
