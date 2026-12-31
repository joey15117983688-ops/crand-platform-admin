<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, Bell } from '@element-plus/icons-vue'
import { db } from '../store'
const pending = computed(() =>
  db.feedback.filter((r) => r.status === '待处理').sort((a, b) => b.time.localeCompare(a.time)),
)
const id = ref(''),
  detail = ref(null),
  editor = ref(null)
const index = computed(() =>
  Math.max(
    0,
    pending.value.findIndex((r) => r.id === id.value),
  ),
)
const current = computed(() => pending.value[index.value])
function step(n) {
  id.value = pending.value[(index.value + n + pending.value.length) % pending.value.length].id
}
watch(
  () => pending.value[0]?.id,
  (next) => {
    id.value = next
  },
)
const selected = computed(() => db.feedback.find((r) => r.id === detail.value))
</script>
<template>
  <section v-if="current" class="card">
    <div class="row bar">
      <div class="inline">
        <el-icon color="#2366ea"><Bell /></el-icon>
        <h2>纠错与复核</h2>
        <el-tag type="danger">{{ pending.length }} 条待处理</el-tag>
      </div>
      <div class="inline">
        <template v-if="pending.length > 1">
          <el-button text :icon="ArrowLeft" aria-label="上一条反馈" @click="step(-1)" />
          <small>{{ index + 1 }} / {{ pending.length }}</small>
          <el-button text :icon="ArrowRight" aria-label="下一条反馈" @click="step(1)" />
        </template>
        <router-link to="/14-0">查看全部 →</router-link>
      </div>
    </div>
    <div class="row pad">
      <FeedbackReplay compact :row="current" />
      <div class="inline">
        <el-button type="primary" @click="editor = current">立即处理</el-button>
        <el-button @click="detail = current.id">查看详情</el-button>
      </div>
    </div>
  </section>
  <FormModal v-if="selected" :title="'反馈详情 · ' + selected.id" :width="690" @close="detail = null">
    <RecordInfo kind="feedback" :row="selected" />
    <template #actions>
      <el-button type="primary" v-if="selected.status === '待处理'" @click="editor = selected">
        立即处理
      </el-button>
    </template>
  </FormModal>
  <RecordEditor
    v-if="editor"
    kind="feedback"
    :row="editor"
    action="resolve"
    title="处理反馈"
    @close="editor = null"
  />
</template>
<style scoped>
.bar {
  padding: 10px 20px;
  border-bottom: 1px solid var(--line);
}
.pad {
  padding: 14px 20px;
}
</style>
