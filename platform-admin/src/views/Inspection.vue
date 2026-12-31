<script setup>
import { useRoute } from 'vue-router'
import { computed, ref, watch } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { db, region, clubName, refresh } from '../store'
import { inspection, statuses } from '../domain/inspection'
const current = ref(''),
  grid = ref()
const route = useRoute()
const status = ref(route.query.status || ''),
  q = ref(route.query.q || '')
watch([status, q], () => grid.value?.first())
const all = computed(() => db.devices.filter((d) => d.clubId).map((d) => inspection(db, d)))
const rows = computed(() =>
  db.clubs
    .map((c) => {
      const devices = all.value
        .filter(
          (d) =>
            d.clubId === c.id &&
            (!status.value || d.status === status.value) &&
            [c.name, region(c), region(c).replace(/[省市区县]/g, ''), d.id]
              .join(' ')
              .toLowerCase()
              .includes(q.value.trim().toLowerCase()),
        )
        .sort((a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status))
      const count = (s) => devices.filter((d) => d.status === s).length
      return {
        ...c,
        devices,
        total: devices.length,
        offline: count('离线'),
        warning: count('异常') + count('预警'),
        pending: count('待巡检'),
        ok: count('正常'),
      }
    })
    .filter((r) => r.total),
)
const device = computed(() => rows.value.flatMap((r) => r.devices).find((d) => d.id === current.value))
const cols = [
  ['name', '球房', 165],
  ['total', '设备总数', 97],
  ['offline', '离线', 75],
  ['warning', '异常 / 预警', 105],
  ['pending', '待巡检', 90],
  ['ok', '正常', 74],
  ['devices', '逐台巡检结果', 310, (r) => r.devices.map((d) => d.id + ' ' + d.status).join('、')],
]
function reset() {
  q.value = ''
  status.value = ''
}
const alerts = computed(() =>
  db.alerts.filter((a) => a.source === current.value && a.status !== '已恢复'),
)
</script>
<template>
  <PageHead>
    <el-button @click="refresh()">刷新</el-button>
    <el-button :icon="Download" @click="grid.download()">导出</el-button>
    <el-button type="primary" @click="$router.push('/10-1')">检测报表</el-button>
  </PageHead>
  <DataGrid ref="grid" :rows="rows" :cols="cols" simple>
    <template #extra>
      <div class="tools inline">
        <el-input class="search" v-model="q" placeholder="搜索球房、区域或设备编号" clearable />
        <el-select aria-label="巡检状态" v-model="status" placeholder="全部巡检状态" clearable>
          <el-option v-for="s in statuses" :key="s" :value="s" />
        </el-select>
        <el-button @click="reset">重置</el-button>
        <div class="inline">
          <el-button
            v-for="s in ['正常', '预警', '异常', '离线', '待巡检']"
            :key="s"
            :type="status === s ? 'primary' : 'default'"
            size="small"
            @click="status = status === s ? '' : s"
          >
            {{ s }} {{ all.filter((d) => d.status === s).length }}
          </el-button>
        </div>
      </div>
    </template>
    <template #name="{ row }">
      <b>{{ row.name }}</b>
      <small class="sub">{{ region(row) }}</small>
    </template>
    <template #devices="{ row }">
      <div class="actions">
        <el-button
          v-for="d in row.devices"
          :key="d.id"
          size="small"
          plain
          :type="['danger', 'danger', 'warning', 'info', 'success'][statuses.indexOf(d.status)]"
          :title="d.status"
          @click="current = d.id"
        >
          {{ d.id }} · {{ d.status }}
        </el-button>
        <small v-if="!row.total">尚未分配</small>
      </div>
    </template>
  </DataGrid>
  <FormModal v-if="device" :title="'设备巡检 · ' + device.id" @close="current = ''">
    <div class="row">
      <b>{{ clubName(device.clubId) }}</b>
      <BadgeState :value="device.status" />
    </div>
    <div v-for="[item, status, reason] in device.items" :key="item" class="line row">
      <span>{{ item }}</span>
      <small>{{ reason }}</small>
      <BadgeState :value="status" />
    </div>
    <p class="sub">最近检测　{{ device.report?.date || '暂无报表' }}</p>
    <p class="sub">
      最近心跳　{{ device.heartbeat || '暂无心跳' }} {{ device.disabled ? ' · 已停用' : '' }}
    </p>
    <p class="danger" v-for="a in alerts" :key="a.id">{{ a.type }} · {{ a.reason }} · {{ a.status }}</p>
    <template #actions>
      <el-button v-if="alerts.length" @click="$router.push({ path: '/15-1', query: { q: device.id } })">
        查看告警
      </el-button>
      <el-button type="primary" @click="$router.push({ path: '/10-1', query: { q: device.id } })">
        查看报表
      </el-button>
    </template>
  </FormModal>
</template>
