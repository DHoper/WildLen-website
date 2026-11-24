<script setup lang="ts">
import { ref } from 'vue'
import { ArrowLeftIcon, ArrowRightIcon, PhotoIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import type { ImageRef } from '~/api'
import { sized } from '@/utils/image'
import { prepareImage } from '@/utils/compress'

/**
 * Uploads images as soon as they're picked and exposes the ordered list via v-model.
 * The first image is the cover. Removed images are cleaned up server-side when the
 * post is saved (or by the orphan sweep if the form is abandoned).
 */
const images = defineModel<ImageRef[]>({ required: true })
const props = withDefaults(defineProps<{ max?: number; invalid?: boolean }>(), { max: 10 })
/** Original files (with EXIF intact) — emitted before they are resized/stripped for upload. */
const emit = defineEmits<{ filesPicked: [files: File[]] }>()

const ui = useUiStore()
const { imageApi } = useApi()
const { t } = useI18n()
const uploading = ref(0)
const dragOver = ref(false)
const input = ref<HTMLInputElement | null>(null)
const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'image/heic']

const addFiles = async (list: FileList | File[]) => {
  let files = Array.from(list).filter((f) => ACCEPT.includes(f.type))
  if (files.length < list.length) ui.toast(t('upload.unsupported'), 'error')
  const tooBig = files.filter((f) => f.size > MAX_BYTES)
  if (tooBig.length) ui.toast(t('upload.tooBig', { n: tooBig.length }), 'error')
  files = files.filter((f) => f.size <= MAX_BYTES)
  const room = props.max - images.value.length - uploading.value
  if (files.length > room) {
    ui.toast(t('upload.tooMany', { max: props.max }), 'error')
    files = files.slice(0, Math.max(room, 0))
  }
  if (!files.length) return

  emit('filesPicked', files)
  uploading.value += files.length
  try {
    const prepared = await Promise.all(files.map((f) => prepareImage(f)))
    const uploaded = await imageApi.upload(prepared, 'photos')
    images.value = [...images.value, ...uploaded]
  } catch (err) {
    ui.toastError(err, t('upload.failed'))
  } finally {
    uploading.value -= files.length
    if (input.value) input.value.value = ''
  }
}

const onDrop = (e: DragEvent) => {
  dragOver.value = false
  if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files)
}

const move = (i: number, d: number) => {
  const next = [...images.value]
  const j = i + d
  if (j < 0 || j >= next.length) return
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  images.value = next
}
const remove = (i: number) => {
  images.value = images.value.filter((_, idx) => idx !== i)
}
</script>

<template>
  <div>
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <div v-for="(img, i) in images" :key="img.id" class="group relative aspect-square overflow-hidden rounded-xl bg-paper-2">
        <img :src="sized(img.url, 400)" alt="" class="size-full object-cover" />
        <span v-if="i === 0" class="absolute top-2 left-2 rounded-full bg-ochre-500 px-2 py-0.5 text-[11px] font-medium text-white">{{ t('upload.cover') }}</span>
        <div class="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
          <div class="flex gap-1">
            <button type="button" class="rounded-full bg-white/90 p-1 text-ink disabled:opacity-30" :disabled="i === 0" :aria-label="t('upload.moveLeft')" @click="move(i, -1)">
              <ArrowLeftIcon class="size-4" />
            </button>
            <button type="button" class="rounded-full bg-white/90 p-1 text-ink disabled:opacity-30" :disabled="i === images.length - 1" :aria-label="t('upload.moveRight')" @click="move(i, 1)">
              <ArrowRightIcon class="size-4" />
            </button>
          </div>
          <button type="button" class="rounded-full bg-white/90 p-1 text-rust-500" :aria-label="t('common.remove')" @click="remove(i)">
            <XMarkIcon class="size-4" />
          </button>
        </div>
      </div>

      <div v-for="n in uploading" :key="`u${n}`" class="grid aspect-square animate-pulse place-items-center rounded-xl bg-paper-2 text-xs text-muted">
        {{ t('upload.uploading') }}
      </div>

      <label
        v-if="images.length + uploading < max"
        class="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center text-sm transition"
        :class="[
          dragOver ? 'border-ochre-500 bg-ochre-100/50' : invalid ? 'border-rust-500 bg-rust-100/30' : 'border-line bg-white hover:border-forest-500',
          images.length ? '' : 'col-span-2 sm:col-span-3 lg:col-span-4 aspect-auto! py-14'
        ]"
        @dragover.prevent="dragOver = true"
        @dragleave="dragOver = false"
        @drop.prevent="onDrop"
      >
        <PhotoIcon class="size-8 text-forest-500" />
        <span class="font-medium text-ink-soft">{{ images.length ? t('upload.addMore') : t('upload.dropzone') }}</span>
        <span v-if="!images.length" class="text-xs text-muted">{{ t('upload.rules', { max }) }}<br />{{ t('upload.privacy') }}</span>
        <input ref="input" type="file" class="sr-only" multiple :accept="ACCEPT.join(',')" @change="(e) => addFiles((e.target as HTMLInputElement).files ?? [])" />
      </label>
    </div>
  </div>
</template>
