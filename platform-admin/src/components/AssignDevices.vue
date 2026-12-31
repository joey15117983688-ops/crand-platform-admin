<script setup>
import { ref, computed } from 'vue'
import { db, commit } from '../store'
import { requireThat } from '../api/check'
defineEmits(['close'])
const props = defineProps({ club: Object })
const c = props.club,
  q = ref(''),
  selected = ref(new Set(c.devices.map((d) => d.id))),
  release = ref(false),
  page = ref(1)
const options = computed(() =>
  [...c.devices, ...db.devices.filter((d) => !d.clubId)].filter((d) =>
    d.id.toLowerCase().includes(q.value.trim().toLowerCase()),
  ),
)
const candidates = computed(() => options.value.filter((d) => !d.clubId && !selected.value.has(d.id)))
const unchanged = computed(
  () => selected.value.size === c.assigned && c.devices.every((d) => selected.value.has(d.id)),
)
const removed = computed(() => c.devices.filter((d) => d.activatedAt && !selected.value.has(d.id)))
function toggle(id, on) {
  release.value = false
  if (!on) selected.value.delete(id)
  else if (selected.value.size < c.quota) selected.value.add(id)
}
function fill() {
  for (const d of candidates.value) {
    if (selected.value.size >= c.quota) break
    toggle(d.id, true)
  }
}
function submit() {
  requireThat(c.quota, '请先新建订单')
  requireThat(selected.value.size <= c.quota, '分配数量超出订单台数')
  requireThat(!removed.value.length || release.value, '请确认移出已激活的设备')
  return commit('assign', { ids: [...selected.value], confirmRelease: release.value }, c)
}
</script>
<template>
  <FormModal
    :title="'分配设备 · ' + c.name"
    :width="616"
    :submit="submit"
    ok="保存分配"
    :disabled="selected.size > c.quota || unchanged"
    @close="$emit('close')"
  >
    <div class="stack">
      <div class="note row">
        订单设备 {{ c.quota }} 台　已选 {{ selected.size }} 台
        <span>
          {{
            selected.size > c.quota
              ? '超出 ' + (selected.size - c.quota)
              : '还可选择 ' + (c.quota - selected.size)
          }}
          台{{ selected.size === c.quota ? ' · 已达上限' : '' }}
        </span>
      </div>
      <el-input v-model="q" clearable placeholder="搜索设备编号" @input="page = 1" />
      <div class="row">
        <small>匹配 {{ options.length }} 台</small>
        <el-button
          type="primary"
          link
          :disabled="selected.size >= c.quota || !candidates.length"
          @click="fill"
        >
          按剩余额度选择
        </el-button>
      </div>
      <div class="two">
        <el-checkbox
          v-for="d in options.slice((page - 1) * 16, page * 16)"
          :key="d.id"
          :model-value="selected.has(d.id)"
          :disabled="!selected.has(d.id) && selected.size >= c.quota"
          @change="(v) => toggle(d.id, v)"
        >
          {{ d.id }}
          <small>{{ d.clubId ? '本球房' : '未分配' }}</small>
        </el-checkbox>
      </div>
      <el-pagination
        v-if="options.length > 16"
        v-model:current-page="page"
        layout="prev,pager,next"
        :total="options.length"
        :page-size="16"
        size="small"
      />
      <div v-if="removed.length">
        <p class="danger">移出后必须重新领码激活。涉及 {{ removed.map((d) => d.id).join('、') }}</p>
        <el-checkbox v-model="release">确认移出以上设备</el-checkbox>
      </div>
      <small>保存后由球房工作人员在小程序扫码激活。</small>
    </div>
  </FormModal>
</template>
