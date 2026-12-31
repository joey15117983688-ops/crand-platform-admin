<script setup>
import { computed } from 'vue'
import { find, clubName, db } from '../store'
const props = defineProps({ id: String })
defineEmits(['close'])
const d = computed(() => find('devices', props.id))
const history = computed(() => db.activations.filter((a) => a.deviceId === props.id))
</script>
<template>
  <FormModal title="设备详情" @close="$emit('close')">
    <el-descriptions border :column="1" v-if="d">
      <el-descriptions-item label="设备编号">{{ d.id }}</el-descriptions-item>
      <el-descriptions-item label="所属球房">
        <router-link v-if="d.clubId" :to="'/1-0/' + d.clubId">{{ clubName(d.clubId) }}</router-link>
        <span v-else>未分配球房</span>
      </el-descriptions-item>
      <el-descriptions-item label="激活状态">
        {{ d.activatedAt ? '已激活' : '未激活' }}　{{ d.activatedAt }}　{{ d.operator }}
      </el-descriptions-item>
      <el-descriptions-item label="连接状态">
        {{ d.disabled ? '已停用' : d.network }}　{{ d.heartbeat }}
      </el-descriptions-item>
      <el-descriptions-item label="主机盒贴">
        {{ d.issued ? '待使用' : d.labelHistory || '未生成' }}
      </el-descriptions-item>
    </el-descriptions>
    <p v-else>设备已移除或暂无访问权限</p>
    <div v-if="history.length" class="pale">
      <b>激活记录</b>
      <p v-for="r in history" :key="r.id">{{ r.time }}　{{ clubName(r.clubId) }}　{{ r.operator }}</p>
    </div>
  </FormModal>
</template>
