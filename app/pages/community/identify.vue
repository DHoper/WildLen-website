<script setup lang="ts">
import { ArrowRightIcon } from '@heroicons/vue/24/outline'
import CommunityHeader from '~/components/community/CommunityHeader.vue'
import HelpPhotos from '~/components/community/HelpPhotos.vue'

const { t } = useI18n()
usePageSeo(() => ({
  title: t('communityHub.sections.identify'),
  description: t('communityHub.descriptions.identify')
}))
</script>

<template>
  <div>
    <CommunityHeader active="identify">
      <template #actions>
        <NuxtLinkLocale to="/gallery/identify" class="btn btn-primary"
          >{{ t('gallery.identifyMode') }} <ArrowRightIcon class="size-4"
        /></NuxtLinkLocale>
      </template>
    </CommunityHeader>
    <div class="container-page py-8"><HelpPhotos mode="identify" /></div>
  </div>
</template>
