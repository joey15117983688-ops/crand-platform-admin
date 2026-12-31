<script setup>
import { computed, ref } from 'vue'
import { Download, Plus } from '@element-plus/icons-vue'
import { db, region, asOf } from '../store'
import { clubInfo, mask, money, pct, sum } from '../domain/billing'
const grid = ref(),
  dialog = ref(null),
  filter = ref(0)
const rows = computed(() => db.clubs.map((c) => clubInfo(db, c, asOf.value)))
const tabs = [
  ['全部球房', () => true],
  ['未建单', (c) => !c.orders.length],
  ['待分配', (c) => c.free],
  ['待激活', (c) => c.pending],
  ['待收款', (c) => c.due],
  ['有逾期', (c) => c.overdue],
]
const cols = [
  ['name', '球房 / 区域', 174],
  ['contact', '联系人 / 电话', 136],
  ['orders', '合作订单', 115, (c) => c.orders.length],
  ['assigned', '设备分配', 135],
  ['active', '激活进度', 116],
  ['due', '当前应收', 145, (c) => money(c.due)],
]
const csv = [
  ['name', '球房'],
  ['region', '区域', 0, region],
  ['address', '详细地址'],
  ['contact', '联系人'],
  ['phone', '电话', 0, (c) => mask(c.phone)],
  ['rate', '默认分润', 0, (c) => pct(c.rate)],
  ['manager', '管理员', 0, (c) => c.managers.map((m) => m.name).join('、')],
  cols[2],
  ...['租赁', '买断'].map((kind) => [
    kind,
    kind + '台数',
    0,
    (c) =>
      sum(
        c.orders.filter((o) => o.kind === kind),
        'quantity',
      ),
  ]),
  cols[3],
  ['free', '待分配'],
  ['excess', '超出订单台数'],
  ['disabled', '已停用'],
  cols[4],
  ['pending', '待激活'],
  cols[5],
  ['overdue', '逾期金额', 0, (c) => money(c.overdue)],
  ['paid', '累计实收', 0, (c) => money(c.paid)],
]
const query = (c) =>
  [
    c.name,
    region(c),
    region(c).replace(/[省市区县]/g, ''),
    c.contact,
    c.phone,
    c.address,
    ...c.managers.flatMap((m) => [m.name, m.phone, m.id]),
    ...c.devices.map((d) => d.id),
    ...c.orders.map((o) => o.id),
  ].join(' ')
function changeFilter(index) {
  filter.value = index
  grid.value.first()
}
</script>
<template>
  <PageHead>
    <el-button :icon="Download" @click="grid.download()">导出</el-button>
    <el-button type="primary" :icon="Plus" @click="dialog = {}">新建球房</el-button>
  </PageHead>
  <DataGrid
    ref="grid"
    :rows="rows"
    :cols="cols"
    :export-cols="csv"
    :actions="195"
    :query="query"
    :include="tabs[filter][1]"
    @reset="filter = 0"
    placeholder="搜索球房、联系人、管理员、设备或订单"
  >
    <template #extra="{ rows }">
      <div class="inline segments">
        <el-button
          v-for="([title, test], i) in tabs"
          :key="title"
          text
          :bg="filter === i"
          :type="filter === i ? 'primary' : ''"
          @click="changeFilter(i)"
        >
          {{ title }}　{{ rows.filter(test).length }}
        </el-button>
      </div>
    </template>
    <template #name="{ row }">
      <router-link :to="'/1-0/' + row.id">
        <b>{{ row.name }}</b>
      </router-link>
      <small class="sub">{{ region(row) }}</small>
    </template>
    <template #contact="{ row }">
      {{ row.contact }}
      <small class="sub">{{ mask(row.phone) }}</small>
    </template>
    <template #orders="{ row }">
      {{ row.orders.length }} 笔
      <small class="sub">{{ row.quota ? '共 ' + row.quota + ' 台' : '未建单' }}</small>
    </template>
    <template #assigned="{ row }">
      已分配 {{ row.assigned }} 台
      <small class="sub">
        <span v-if="row.excess" class="danger">超出 {{ row.excess }} 台</span>
        <span v-else :class="{ warn: row.free }">待分配 {{ row.free }} 台</span>
      </small>
    </template>
    <template #active="{ row }">
      已激活 {{ row.active }} 台
      <small class="sub">待激活 {{ row.pending }} 台</small>
    </template>
    <template #due="{ row, value }">
      <b :class="row.overdue ? 'danger' : row.due ? 'warn' : ''">
        {{ row.orders.length ? value : '—' }}
      </b>
      <small class="sub" v-if="row.overdue">逾期 {{ money(row.overdue) }}</small>
    </template>
    <template #actions="{ row }">
      <router-link :to="'/1-0/' + row.id">详情</router-link>
      <el-button link type="primary" @click="dialog = { club: row }">编辑资料</el-button>
      <el-button link type="primary" @click="dialog = { club: row, admins: true }">管理员</el-button>
    </template>
  </DataGrid>
  <ClubEdit
    v-if="dialog"
    v-bind="dialog"
    @success="
      ({ id }) => {
        if (!dialog.club) $router.push('/1-0/' + id)
      }
    "
    @close="dialog = null"
  />
</template>
<style scoped>
.segments {
  padding: 0 16px 15px;
  gap: 4px;
}
.segments .el-button {
  padding: 8px 12px;
  height: 32px;
}
</style>
