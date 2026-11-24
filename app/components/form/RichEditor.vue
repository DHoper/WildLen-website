<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type Quill from 'quill'
import type { Delta } from '~/api'
import { prepareImage } from '@/utils/compress'
import 'quill/dist/quill.snow.css'

/**
 * Quill 2 editor bound to a Delta via v-model. Images are uploaded to the API and
 * embedded by URL; the server attaches them to the post on save.
 */
const model = defineModel<Delta | null>({ default: null })
const props = withDefaults(defineProps<{ placeholder?: string; invalid?: boolean; folder?: 'community' | 'photos' }>(), {
  placeholder: '',
  folder: 'community'
})

const ui = useUiStore()
const { imageApi } = useApi()
const { t } = useI18n()
const el = ref<HTMLDivElement | null>(null)
const quill = shallowRef<Quill | null>(null)
const uploading = ref(false)

const pickImage = () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/jpeg,image/png,image/webp,image/heic'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file || !quill.value) return
    if (file.size > 10 * 1024 * 1024) return ui.toast(t('upload.imageTooBig'), 'error')
    uploading.value = true
    try {
      const [img] = await imageApi.upload([await prepareImage(file, 1920)], props.folder)
      const range = quill.value.getSelection(true)
      quill.value.insertEmbed(range.index, 'image', img!.url, 'user')
      quill.value.setSelection(range.index + 1, 0)
    } catch (err) {
      ui.toastError(err, t('upload.failed'))
    } finally {
      uploading.value = false
    }
  }
  input.click()
}

onMounted(async () => {
  const { default: QuillCtor } = await import('quill')
  const q = new QuillCtor(el.value!, {
    theme: 'snow',
    placeholder: props.placeholder,
    modules: {
      toolbar: {
        container: [
          [{ header: 2 }, { header: 3 }],
          ['bold', 'italic', 'underline', 'strike'],
          ['blockquote', { list: 'ordered' }, { list: 'bullet' }],
          ['link', 'image'],
          ['clean']
        ],
        handlers: { image: pickImage }
      }
    }
  })
  if (model.value) q.setContents(model.value.ops as never, 'silent')
  q.on('text-change', () => {
    model.value = q.getLength() > 1 || q.getContents().ops.some((o) => typeof o.insert !== 'string') ? (q.getContents() as Delta) : null
  })
  quill.value = q
})

onBeforeUnmount(() => {
  quill.value?.off('text-change')
})
</script>

<template>
  <div class="relative" :class="{ 'rich-invalid': invalid }">
    <div ref="el" />
    <div v-if="uploading" class="absolute inset-x-0 bottom-0 rounded-b-xl bg-forest-800/90 py-2 text-center text-xs text-paper">{{ t('upload.editorUploading') }}</div>
  </div>
</template>

<style>
.rich-invalid .ql-toolbar.ql-snow,
.rich-invalid .ql-container.ql-snow {
  border-color: var(--color-rust-500);
}
</style>
