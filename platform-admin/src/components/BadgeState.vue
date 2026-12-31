<script setup>
defineProps({ value: String })
const tone = (s) =>
  /异常|离线|失败|预警|驳回|拒绝|逾期/.test(s)
    ? 'danger'
    : /停用|已限制|取消|已下架|已退款|过期|清理/.test(s)
      ? 'info'
      : /待赴约|生成中|录制中|处理中/.test(s)
        ? 'primary'
        : /待|草稿|未/.test(s)
          ? 'warning'
          : 'success'
</script>
<template>
  <el-tag v-if="value" :type="tone(value)" class="state" disable-transitions>{{ value }}</el-tag>
  <span v-else>—</span>
</template>
