<script setup>
import { computed, ref } from 'vue'
import {
  Plus,
  House,
  Monitor,
  TrendCharts,
  DocumentChecked,
  ArrowRight,
  Connection,
  Wallet,
} from '@element-plus/icons-vue'
import { db, asOf, region } from '../store'
const span = ref(7),
  creating = ref(false)
const devices = computed(() => db.devices.filter((d) => d.clubId)),
  matches = computed(() => db.matches.filter((m) => m.date === asOf.value))
const online = computed(() => devices.value.filter((d) => d.network === '在线').length)
const todos = computed(() => [
  [
    '设备离线',
    devices.value.filter((r) => r.network === '离线').length,
    '/15-0?status=离线',
    Connection,
  ],
  ['退款审核', db.refunds.filter((r) => r.status === '待审核').length, '/11-4?status=待审核', Wallet],
])
const cards = computed(() => [
  [
    '球房总数',
    db.clubs.length,
    '家',
    '已分配设备 ' + new Set(devices.value.map((d) => d.clubId)).size + ' 家',
    House,
    '#2164e8',
    '/1-0',
  ],
  [
    '在线设备',
    online.value,
    '台',
    '在线率 ' + ((online.value * 100) / (devices.value.length || 1)).toFixed(1) + '%',
    Monitor,
    '#009983',
    '/15-0',
  ],
  [
    '今日对局',
    matches.value.length,
    '场',
    '进行中 ' + matches.value.filter((m) => m.status === '进行中').length + ' 场',
    TrendCharts,
    '#7856dd',
    '/4-0',
  ],
  [
    '待处理事项',
    todos.value[0][1] + todos.value[1][1],
    '项',
    '设备离线及退款审核',
    DocumentChecked,
    '#d8790e',
    '',
  ],
])
const series = computed(() => db.trend.slice(-span.value))
const max = computed(() => Math.ceil(Math.max(4, ...series.value.map((r) => r.matches)) / 4) * 4)
const points = computed(() =>
  series.value.map((r, i) => ({
    ...r,
    x: 38 + (560 * i) / Math.max(1, series.value.length - 1),
    y: 184 - (r.matches / max.value) * 160,
  })),
)
const line = computed(() => points.value.map((p) => p.x + ',' + p.y).join(' '))
const rooms = computed(() =>
  db.clubs.map((c) => {
    const ds = devices.value.filter((d) => d.clubId === c.id)
    return {
      ...c,
      area: region(c),
      online: ds.filter((d) => d.network === '在线').length + ' / ' + ds.length,
      games: matches.value.filter((m) => m.clubId === c.id).length + ' 场',
    }
  }),
)
</script>
<template>
  <PageHead>
    <el-button type="primary" :icon="Plus" @click="creating = true">新建球房</el-button>
  </PageHead>
  <ClubEdit
    v-if="creating"
    @close="creating = false"
    @success="({ id }) => $router.push('/1-0/' + id)"
  />
  <div class="stack">
    <div class="four gap">
      <button
        v-for="[title, n, unit, desc, icon, color, url] in cards"
        :key="title"
        class="card pad metric"
        :style="{ '--tone': color }"
        @click="url ? $router.push(url) : $refs.todo.scrollIntoView({ block: 'center' })"
      >
        <div class="row">
          {{ title }}
          <el-icon><component :is="icon" /></el-icon>
        </div>
        <div class="kpi">
          {{ n }}
          <small>{{ unit }}</small>
        </div>
        <small>{{ desc }}</small>
      </button>
    </div>
    <ReviewSpot />
    <div class="overview">
      <section class="card pad">
        <div class="row">
          <h2>对局趋势</h2>
          <el-radio-group v-model="span" size="small">
            <el-radio-button :value="7">近7天</el-radio-button>
            <el-radio-button :value="30">近30天</el-radio-button>
          </el-radio-group>
        </div>
        <small>每日场次</small>
        <svg viewBox="0 0 630 222" aria-label="每日对局数" role="img">
          <defs>
            <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
              <stop stop-color="#3378ff" stop-opacity=".24" />
              <stop offset="1" stop-color="#3378ff" stop-opacity=".015" />
            </linearGradient>
          </defs>
          <g v-for="i in [0, 1, 2, 3, 4]" :key="i">
            <text x="2" :y="188 - i * 40">{{ (max * i) / 4 }}</text>
            <path stroke="#e7edf5" :d="'M38 ' + (184 - i * 40) + ' h560'" />
          </g>
          <polygon v-if="line" :points="'38,184 ' + line + ' 598,184'" fill="url(#area)" />
          <polyline
            :points="line"
            fill="none"
            stroke="#246aff"
            stroke-linejoin="round"
            stroke-width="2.7"
          />
          <g v-for="(p, i) in points" :key="p.id">
            <circle
              :cx="p.x"
              :cy="p.y"
              :r="span === 7 ? 4 : 3"
              stroke="#246aff"
              stroke-width="2"
              fill="white"
            >
              <title>{{ p.date }} · {{ p.matches }} 场</title>
            </circle>
            <text v-if="span === 7 || i % 6 === 0 || i === 29" :x="p.x" y="210" text-anchor="middle">
              {{ p.date.slice(5) }}
            </text>
          </g>
        </svg>
      </section>
      <div class="card pad" ref="todo">
        <h2>待处理事项</h2>
        <router-link class="todo" v-for="[title, n, url, icon] in todos" :to="url" :key="title">
          <el-icon><component :is="icon" /></el-icon>
          {{ title }}
          <strong>{{ n }}</strong>
          <el-icon><ArrowRight /></el-icon>
        </router-link>
      </div>
    </div>
    <DataGrid
      simple
      :rows="rooms"
      :cols="[
        ['name', '球房名称', 175],
        ['area', '区域', 150],
        ['online', '在线 / 已分配'],
        ['games', '今日对局'],
      ]"
      :actions="110"
    >
      <template #extra>
        <div class="row pad">
          <h2>球房运行情况</h2>
          <router-link to="/1-0">全部球房　→</router-link>
        </div>
      </template>
      <template #actions="{ row }"><router-link :to="'/1-0/' + row.id">查看球房</router-link></template>
    </DataGrid>
  </div>
</template>
<style scoped>
.metric {
  color: var(--navy);
  font-size: 14px;
  text-align: left;
}
.metric:hover {
  border-color: var(--tone);
}
.metric .row {
  font-size: 15px;
}
.metric .kpi {
  font-size: 29px;
}
.metric .el-icon,
.todo > .el-icon:first-child {
  padding: 8px;
  width: 36px;
  height: 36px;
  font-size: 20px;
  background: color-mix(in srgb, var(--tone) 9%, white);
  color: var(--tone);
  border-radius: 10px;
}
.overview {
  display: grid;
  grid-template-columns: 2.1fr 1fr;
  gap: 16px;
}
.todo {
  --tone: #db3d4b;
  color: var(--navy);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 22px 0;
  border-bottom: 1px solid var(--line);
}
.todo:last-child {
  --tone: #d77900;
  border: 0;
}
.todo strong {
  color: var(--tone);
  margin-left: auto;
  font-size: 20px;
}
svg {
  display: block;
  width: 100%;
  max-height: 255px;
}
text {
  font-size: 12px;
  fill: #66819d;
}
circle:hover {
  fill: #2367ef;
}
@media (max-width: 760px) {
  .overview {
    grid-template-columns: 1fr;
  }
  .metric {
    padding: 10px;
  }
  .metric .el-icon {
    width: 26px;
    height: 26px;
    padding: 4px;
  }
}
</style>
