<script setup>
import { ref } from 'vue'
import { busy, errorText } from '../store'
const props = defineProps({
  title: String,
  width: { default: 560 },
  submit: Function,
  ok: { default: '保存' },
  disabled: Boolean,
})
const emit = defineEmits(['close', 'success'])
const error = ref(''),
  saving = ref(false)
async function save() {
  if (!props.submit || busy.value || saving.value || props.disabled) return
  saving.value = true
  error.value = ''
  try {
    const value = await props.submit()
    emit('success', value)
    emit('close')
  } catch (e) {
    error.value = errorText(e)
  } finally {
    saving.value = false
  }
}
</script>
<template>
  <el-dialog
    :title="title"
    :model-value="true"
    :width="width"
    align-center
    :close-on-click-modal="false"
    append-to-body
    :before-close="() => !saving && emit('close')"
  >
    <el-form label-position="top" @submit.prevent="save" @input="error = ''"><slot /></el-form>
    <template #footer>
      <el-alert v-if="error" :title="error" type="error" show-icon :closable="false" />
      <div class="end">
        <el-button :disabled="saving" @click="emit('close')">{{ submit ? '取消' : '关闭' }}</el-button>
        <slot name="actions" />
        <el-button v-if="submit" type="primary" :loading="saving" :disabled="disabled" @click="save">
          {{ ok }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>
