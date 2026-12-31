<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Download, Plus } from '@element-plus/icons-vue'
import { db, find, clubName, person, refresh } from '../store'
import { resources } from '../api/contract'
import { pageMap, cols, createNames, actions } from '../domain/catalog'
const route = useRoute(),
  router = useRouter(),
  grid = ref(),
  editor = ref(null),
  detail = ref(''),
  room = ref('')
const kind = pageMap[route.name]
const def = resources[kind],
  columns = cols[kind]
const current = computed(() => rows.value.find((r) => r.id === detail.value))
const rows = computed(() =>
  kind === 'players'
    ? db.players.filter((p) => p.status !== '暂无统计')
    : kind === 'deliveries'
      ? db.deliveries.filter((row) => find('ads', row.adId)?.status === '投放中')
      : kind === 'rivals'
        ? db.rivals.map((r) => ({ ...r, status: '已统计' }))
        : kind === 'categories'
          ? [...db[kind]].sort((a, b) => a.sort - b.sort)
          : db[kind],
)
const filters = computed(() => {
  const list = []
  if (kind === 'rivals') list.push(['status', '全部状态', ['已统计']])
  else if (def.shape.properties.status)
    list.push([
      'status',
      '全部状态',
      def.shape.properties.status.enum.filter((s) => kind !== 'players' || s !== '暂无统计'),
    ])
  if (['matches', 'feedback', 'alerts', 'reports', 'diagnostics'].includes(kind)) {
    const k = { matches: 'mode', reports: 'vision', diagnostics: 'source' }[kind] || 'type'
    list.push([
      k,
      { mode: '全部模式', vision: '视觉检测', source: '全部来源', type: '全部类型' }[k],
      [...new Set(rows.value.map((r) => r[k]))],
    ])
  }
  return list
})
function act(r, [title, key, extra]) {
  if (key === 'goto') return router.push(extra)
  if (key === 'club') {
    room.value = find('clubs', r.clubId)
    return
  }
  editor.value = { kind, row: r, action: key, title, extra }
}
function show(r) {
  detail.value = r.id
}
const width = computed(() =>
  Math.max(100, ...rows.value.map((r) => Math.min(210, 90 + actions(kind, r).length * 52))),
)
const search = (r) =>
  [
    r.id,
    r.userId,
    r.host,
    r.guest,
    r.a,
    r.b,
    r.deviceId,
    r.matchId,
    r.clubId ? clubName(r.clubId) : '',
    r.userId ? person(r.userId) : '',
    ...columns.map(([k, , , get]) => (get ? get(r) : r[k])),
  ].join(' ')
</script>
<template>
  <PageHead>
    <el-button v-if="kind === 'feedback'" @click="refresh()">刷新</el-button>
    <el-button :icon="Download" @click="grid.download()">导出</el-button>
    <el-button v-if="kind === 'alerts'" @click="router.push('/10-2')">通知设置</el-button>
    <el-button
      type="primary"
      v-if="createNames[kind]"
      :icon="Plus"
      @click="editor = { kind, action: kind + 'Create', title: createNames[kind] }"
    >
      {{ createNames[kind] }}
    </el-button>
  </PageHead>
  <DataGrid
    ref="grid"
    :cols="columns"
    :rows="rows"
    :actions="width"
    :filters="filters"
    :query="search"
    :placeholder="'搜索' + def.title + '、编号或关键字'"
  >
    <template #extra v-if="kind === 'categories'">
      <div class="pad">
        <h2>错误类型</h2>
        <small>仅启用的类型可在提交反馈时选择，修改名称不会改变历史记录。</small>
      </div>
    </template>
    <template v-if="kind === 'feedback'" #id="{ row }">
      <b>{{ row.id }}</b>
      <small class="sub">{{ row.time }}</small>
    </template>
    <template v-if="kind === 'feedback'" #matchId="{ row }">
      {{ row.clubId ? clubName(row.clubId) : '' }}
      <small class="sub">{{ row.matchId }} · 第 {{ row.frame }} 局 · 第 {{ row.shot }} 杆</small>
    </template>
    <template #user="{ row }">
      {{ row.user }}
      <small class="sub">{{ row.userId }}</small>
    </template>
    <template #content="{ value }">
      <span class="excerpt">{{ value }}</span>
    </template>
    <template #last="{ row, value }">
      {{ value }}
      <small v-if="row.attempts.at(-1)?.reason" class="sub danger">
        {{ row.attempts.at(-1).reason }}
      </small>
    </template>
    <template #status="{ row, value }">
      <BadgeState :value="value" />
      <small v-if="row.questions?.some((q) => !q.reply)" class="sub warn">待回复异议</small>
    </template>
    <template #actions="{ row }">
      <el-button link type="primary" @click="show(row)">
        {{ kind === 'notices' ? '预览' : '详情' }}
      </el-button>
      <el-button v-for="a in actions(kind, row)" :key="a[0]" link type="primary" @click="act(row, a)">
        {{ a[0] }}
      </el-button>
    </template>
  </DataGrid>
  <FormModal v-if="current" :title="def.title + ' · ' + current.id" :width="690" @close="detail = ''">
    <RecordInfo :kind="kind" :row="current" />
    <template #actions>
      <el-button
        v-for="a in actions(kind, current)"
        :key="a[0]"
        type="primary"
        plain
        @click="act(current, a)"
      >
        {{ a[0] }}
      </el-button>
    </template>
  </FormModal>
  <RecordEditor v-if="editor" v-bind="editor" @close="editor = null" />
  <ClubEdit v-if="room" :club="room" @close="room = null" />
</template>
<style scoped>
.excerpt {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: pre-line;
}
</style>
