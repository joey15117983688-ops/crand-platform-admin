<script setup>
import { ref } from 'vue'
import { db, perform, clubName } from '../store'
defineEmits(['close'])
const device = ref('')
function open(r) {
  device.value = r.deviceId
  if (!r.read) perform('seen', {}, r, '')
}
</script>
<template>
  <FormModal title="激活提醒" :width="720" @close="$emit('close')">
    <DataGrid
      simple
      :rows="db.activations"
      :cols="[
        ['deviceId', '设备编号'],
        ['clubId', '球房', 135, (r) => clubName(r.clubId)],
        ['time', '激活时间', 165],
        ['operator', '经办人'],
      ]"
      empty="暂无新的激活提醒"
    >
      <template #deviceId="{ row }">
        <el-badge is-dot :hidden="row.read">
          <el-button type="primary" link @click="open(row)">{{ row.deviceId }}</el-button>
        </el-badge>
      </template>
    </DataGrid>
    <DeviceDetail v-if="device" :id="device" @close="device = ''" />
  </FormModal>
</template>
