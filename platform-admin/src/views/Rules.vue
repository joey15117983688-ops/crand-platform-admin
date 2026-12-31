<script setup>
import { computed, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage } from 'element-plus'
import { rows, groups, ruleModes, preset, toggle } from '../domain/rules'
import { db, busy, perform, confirm } from '../store'
const modes = ['pro', 'standard', 'practice']
const saved = ref(null),
  draft = ref({}),
  q = ref(''),
  group = ref(''),
  diff = ref(false)
const count = (a, b) =>
  modes.reduce((n, k) => n + rows.filter((r) => a[k][r.id] !== b[k][r.id]).length, 0)
const changes = computed(() => (saved.value ? count(draft.value, saved.value) : 0))
const load = () => {
  const r = db.rules[0]
  if (!r) return
  saved.value = r
  draft.value = Object.fromEntries(modes.map((k) => [k, { ...r[k] }]))
}
watch(
  () => db.rules,
  () => {
    if (!changes.value) load()
  },
  { immediate: true },
)
const display = (r, k) =>
  r.id === 'minPenalty' && !draft.value[k].penalty ? '免罚' : draft.value[k][r.id]
const shown = computed(() =>
  rows.filter(
    (r) =>
      (!group.value || group.value === r.group) &&
      (r.group + r.name + r.desc).includes(q.value.trim()) &&
      (!diff.value || new Set(modes.map((k) => display(r, k))).size > 1),
  ),
)
const grouped = computed(() =>
  shown.value.flatMap((r, i) =>
    i && shown.value[i - 1].group === r.group
      ? [r]
      : [{ id: 'heading-' + r.group, heading: r.group }, r],
  ),
)
const span = ({ row, columnIndex }) => (row.heading ? (columnIndex === 0 ? [1, 4] : [0, 0]) : [1, 1])
function change(mode, r, on) {
  const before = { ...mode }
  toggle(mode, r, on)
  const linked = rows.filter((x) => before[x.id] !== mode[x.id]).length - 1
  if (linked > 0) ElMessage.info('已同步调整 ' + linked + ' 项关联规则')
}
async function reset() {
  if (await confirm('将本页草稿恢复为默认配置，保存后生效。'))
    draft.value = Object.fromEntries(modes.map((k, i) => [k, { ...preset[i] }]))
}
async function save() {
  if (await perform('saveRules', draft.value, saved.value, '规则已保存，下一场对局生效')) load()
}
onBeforeRouteLeave(() => !changes.value || confirm('规则尚未保存，确认放弃本次修改？'))
</script>
<template>
  <PageHead>
    <small v-if="saved">版本 V{{ saved.version }}</small>
  </PageHead>
  <section v-if="saved" class="card gridbox">
    <div class="tools inline">
      <el-input v-model="q" clearable placeholder="搜索规则名称或说明" class="search" />
      <el-select v-model="group" clearable placeholder="全部分类">
        <el-option v-for="g in groups" :key="g" :value="g" />
      </el-select>
      <el-checkbox v-model="diff">只看差异</el-checkbox>
      <small>{{ shown.length }} / {{ rows.length }} 项</small>
    </div>
    <el-table
      :data="grouped"
      :span-method="span"
      :row-class-name="({ row }) => (row.heading ? 'group-header' : '')"
      row-key="id"
      height="max(320px,calc(100dvh - 332px))"
    >
      <el-table-column label="规则说明" min-width="318">
        <template #default="{ row }">
          <b v-if="row.heading" class="link">{{ row.heading }}</b>
          <template v-else>
            <b>{{ row.name }}</b>
            <small v-if="row.manual">· 现场判断</small>
            <span class="sub">{{ row.desc }}</span>
          </template>
        </template>
      </el-table-column>
      <el-table-column
        v-for="(k, i) in modes"
        :key="k"
        :label="ruleModes[i] + ' · ' + Object.values(draft[k]).filter((x) => x === true).length"
        width="138"
        align="center"
      >
        <template #default="{ row }">
          <template v-if="row.id && !row.heading">
            <el-select
              v-if="row.choices"
              v-model="draft[k][row.id]"
              :disabled="display(row, k) === '免罚'"
              size="small"
            >
              <el-option
                v-for="v in row.choices"
                :key="v"
                :value="v"
                :label="
                  display(row, k) === '免罚'
                    ? '免罚'
                    : !v
                      ? '不限时'
                      : v + (row.id === 'minPenalty' ? ' 分' : ' 秒')
                "
              />
            </el-select>
            <el-checkbox
              v-else
              :model-value="draft[k][row.id]"
              :aria-label="ruleModes[i] + row.name"
              @change="(v) => change(draft[k], row, v)"
            />
          </template>
        </template>
      </el-table-column>
    </el-table>
    <footer class="row">
      <div>
        {{ changes ? changes + ' 项改动尚未保存' : '保存后从下一场对局生效' }}
        <small class="sub">练习模式默认不勾选规则，可按需开启。</small>
      </div>
      <div class="inline">
        <el-button v-if="saved.version !== db.rules[0]?.version" @click="load">载入最新配置</el-button>
        <el-button @click="reset">恢复默认</el-button>
        <el-button type="primary" :disabled="!changes" :loading="busy" @click="save">保存配置</el-button>
      </div>
    </footer>
  </section>
</template>
<style scoped>
:deep(.group-header td.el-table__cell) {
  background: #f0f5ff;
  padding: 6px 0;
}
</style>
