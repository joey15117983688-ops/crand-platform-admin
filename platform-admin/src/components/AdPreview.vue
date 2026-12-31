<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { previewAsset } from '../api/client'
const props = defineProps({ url: String, mime: String, file: Object })
const src = ref(''),
  error = ref('')
let objectUrl = '',
  update = 0
function release() {
  if (objectUrl) URL.revokeObjectURL(objectUrl)
  objectUrl = ''
  src.value = ''
}
watch(
  () => [props.url, props.file],
  async () => {
    const seq = ++update
    release()
    error.value = ''
    try {
      const asset = props.file || (await previewAsset(props.url))
      if (seq !== update) return
      if (typeof asset === 'string') src.value = asset
      else if (asset) src.value = objectUrl = URL.createObjectURL(asset)
      else if (props.url) error.value = '素材不存在，请重新上传'
    } catch {
      error.value = '本机素材读取失败'
    }
  },
  { immediate: true },
)
onUnmounted(() => {
  update++
  release()
})
</script>
<template>
  <template v-if="src">
    <video v-if="(file?.type || mime)?.startsWith('video/')" :src="src" controls />
    <img v-else :src="src" class="asset" alt="广告素材预览" @error="error = '素材无法预览'" />
  </template>
  <p v-if="error" class="danger">{{ error }}</p>
</template>
