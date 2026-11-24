<script setup lang="ts">
import { CameraIcon } from '@heroicons/vue/24/outline'
import CommunityHeader from '~/components/community/CommunityHeader.vue'
import HelpPhotos from '~/components/community/HelpPhotos.vue'

const { t } = useI18n()
usePageSeo(() => ({
  title: t('communityHub.sections.critique'),
  description: t('communityHub.descriptions.critique')
}))
</script>

<template>
  <div>
    <CommunityHeader active="critique">
      <template #actions>
        <NuxtLinkLocale to="/gallery/new" class="btn btn-outline"
          ><CameraIcon class="size-4" /> {{ t('communityHub.askCritique') }}</NuxtLinkLocale
        >
      </template>
    </CommunityHeader>
    <div class="container-page py-8"><HelpPhotos mode="critique" /></div>
  </div>
</template>
