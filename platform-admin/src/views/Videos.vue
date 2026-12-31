<script setup>
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import { Setting, Download } from '@element-plus/icons-vue'
import { db, find, person, clubName, commit, listOptions } from '../store'
import { resources } from '../api/contract'
const grid = ref(),
  keep = ref(),
  currentId = ref(),
  range = ref([])
const rows = computed(() =>
  db.videos.map((v) => {
    const m = find('matches', v.matchId)
    const days = db.retention[0]?.[{ 全场录像: 'full', 单杆视频: 'shot', 精彩集锦: 'clip' }[v.type]]
    return {
      ...v,
      clubId: m?.clubId,
      device: m?.deviceId,
      players: m ? person(m.a) + ' / ' + person(m.b) : '—',
      expire: v.status === '已清理' ? '—' : dayjs(v.time).add(days, 'day').format('YYYY-MM-DD'),
    }
  }),
)
const current = computed(() => rows.value.find((r) => r.id === currentId.value))
const cols = [
  ['players', '球员 / 场次', 155],
  ['type', '视频类型', 125],
  ['time', '录制时间', 158],
  ['clubId', '球房 / 设备编号', 152, (r) => clubName(r.clubId)],
  ['status', '视频状态', 118],
  ['expire', '预计清理', 120],
]
const filters = computed(() => [
  ['type', '全部类型', resources.videos.shape.properties.type.enum],
  ['clubId', '全部球房', listOptions('clubs')],
  ['status', '全部状态', resources.videos.shape.properties.status.enum],
])
const fields = { full: '全场录像', shot: '单杆视频', clip: '精彩集锦' }
function save() {
  const { id, version, ...body } = keep.value
  return commit('saveRetention', body, keep.value)
}
</script>
<template>
  <PageHead>
    <el-button :icon="Download" @click="grid.download()">导出</el-button>
    <el-button
      type="primary"
      :icon="Setting"
      :disabled="!db.retention.length"
      @click="keep = { ...db.retention[0] }"
    >
      清理周期
    </el-button>
  </PageHead>
  <DataGrid
    ref="grid"
    :rows="rows"
    :cols="cols"
    :export-cols="[['id', '录像编号'], ['matchId', '场次'], ['device', '设备编号'], ...cols]"
    :filters="filters"
    :query="(r) => [r.id, r.players, r.matchId, r.device].join(' ')"
    :include="
      (r) => !range?.length || (r.time.slice(0, 10) >= range[0] && r.time.slice(0, 10) <= range[1])
    "
    @reset="range = []"
    placeholder="搜索球员、场次或录像编号"
    :actions="107"
  >
    <template #filters>
      <el-date-picker
        v-model="range"
        type="daterange"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        value-format="YYYY-MM-DD"
        style="max-width: 280px"
        @change="grid.first()"
      />
    </template>
    <template #players="{ row }">
      {{ row.players }}
      <small class="sub">{{ row.matchId }}</small>
    </template>
    <template #type="{ row }">
      {{ row.type }}
      <small class="sub" v-if="row.shot">第 {{ row.frame }} 局 · 第 {{ row.shot }} 杆</small>
    </template>
    <template #clubId="{ row, value }">
      {{ value }}
      <small class="sub">{{ row.device }}</small>
    </template>
    <template #actions="{ row }">
      <el-button type="primary" link @click="currentId = row.id">
        {{ row.url ? '播放' : row.error ? '失败原因' : '详情' }}
      </el-button>
    </template>
  </DataGrid>
  <FormModal
    v-if="current"
    :width="720"
    :title="current.type + ' · ' + current.id"
    @close="currentId = null"
  >
    <MatchPanel :id="current.matchId" :video-id="current.id" />
  </FormModal>
  <FormModal v-if="keep" title="清理周期" :submit="save" ok="保存配置" @close="keep = null">
    <el-form-item v-for="(label, key) in fields" :key="key" :label="label + '（天）'" required>
      <el-input-number v-model="keep[key]" :min="1" :max="3650" :precision="0" />
    </el-form-item>
    <small>预计清理日期按录制日加保存天数计算。</small>
  </FormModal>
</template>
