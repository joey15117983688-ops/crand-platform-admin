<script setup>
import { computed, ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { db, person, clubName, find } from '../store'
import { money, mask, sum } from '../domain/billing'
const grid = ref(),
  selected = ref(''),
  tab = ref('matches'),
  action = ref(''),
  match = ref('')
const rows = computed(() =>
  db.users.map((r) => {
    const profile = find('players', r.id),
      orders = db.purchases.filter((o) => o.userId === r.id),
      paid = sum(
        orders.filter((o) => ['已支付', '已核对'].includes(o.status)),
        'cents',
      )
    const matches = db.matches
      .filter((m) => [m.a, m.b].includes(r.id))
      .map((m) => ({
        ...m,
        opponent: person(m.a === r.id ? m.b : m.a),
        score: (m.a === r.id ? [m.scoreA, m.scoreB] : [m.scoreB, m.scoreA]).join(' : '),
      }))
    const invites = db.invites.filter((m) => [m.host, m.guest].includes(r.id)),
      feedback = db.feedback.filter((m) => m.userId === r.id),
      logs = db.logs.filter((l) => l.target === 'users' && l.targetId === r.id)
    const role = [profile && '球员', r.clubId && '球房管理员'].filter(Boolean).join(' · ') || '普通用户'
    return {
      ...r,
      orders,
      paid,
      profile,
      matches,
      invites,
      feedback,
      role,
      logs,
      club: r.clubId ? clubName(r.clubId) : '',
      memo: logs.find((l) => l.action === '添加备注')?.note,
    }
  }),
)
const user = computed(() => rows.value.find((u) => u.id === selected.value))
const cols = [
  ['name', '用户 / 账号', 138],
  ['phone', '手机 / 来源', 137, (u) => mask(u.phone)],
  ['role', '身份 / 管理球房', 137],
  ['games', '有效对局', 125, (u) => u.profile?.games ?? '—'],
  ['paid', '已确认消费', 122, (u) => money(u.paid)],
  ['invites', '约球 / 纠错', 107, (u) => u.invites.length],
  ['status', '状态', 96],
]
const csv = [
  cols[0],
  ['id', '账号'],
  cols[1],
  ['source', '注册来源'],
  cols[2],
  ['club', '管理球房'],
  cols[3],
  ['highest', '单杆最高', 0, (u) => u.profile?.highest],
  cols[4],
  ['orders', '消费笔数', 0, (u) => u.orders.length],
  ['meets', '约球次数', 0, (u) => u.invites.length],
  ['feedback', '纠错条数', 0, (u) => u.feedback.length],
  cols[6],
]
const filters = computed(() => [
  ['role', '全部身份', ['球员', '球房管理员', '普通用户'], (u, s) => u.role.includes(s)],
  ['status', '全部状态', ['正常', '已限制']],
  ['source', '全部来源', [...new Set(db.users.map((r) => r.source))]],
])
const query = (u) =>
  [u.id, u.name, u.phone, mask(u.phone), u.club, ...u.orders.map((o) => o.id)].join(' ')
const clubCol = ['clubId', '球房', 150, (r) => clubName(r.clubId)]
const tabs = {
  matches: [
    '对局记录',
    [
      ['id', '场次'],
      clubCol,
      ['opponent', '对手'],
      ['score', '本人 : 对手'],
      ['mode', '模式', 90],
      ['status', '状态', 95],
    ],
  ],
  orders: [
    '消费与退款',
    [
      ['id', '订单号', 95],
      ['product', '套餐'],
      ['cents', '实付金额', 110, (r) => money(r.cents)],
      ['method', '支付方式'],
      ['status', '支付状态'],
      [
        'refund',
        '退款进度',
        180,
        (r) =>
          db.refunds
            .filter((f) => f.purchaseId === r.id)
            .map((f) => [f.id, money(f.cents), f.reason, f.status].join(' · '))
            .join(' / ') || '—',
      ],
    ],
  ],
  invites: [
    '约球记录',
    [
      ['time', '开始时间', 165],
      ['host', '发起人', 110, (r) => person(r.host)],
      ['guest', '受邀人', 110, (r) => person(r.guest)],
      clubCol,
      ['status', '状态'],
    ],
  ],
  feedback: [
    '纠错反馈',
    [
      ['time', '提交时间', 165],
      ['id', '反馈单号'],
      ['matchId', '场次'],
      ['type', '问题类型'],
      ['result', '客户可见结果', 165],
      ['status', '状态'],
    ],
  ],
  club: ['球房权限'],
  logs: [
    '操作记录',
    [
      ['time', '时间', 170],
      ['actor', '操作人', 115],
      ['action', '操作'],
      ['note', '说明', 210],
    ],
  ],
}
function show(u) {
  selected.value = u.id
  tab.value = u.profile ? 'matches' : u.club ? 'club' : 'logs'
}
const operate = (u) => (u.status === '正常' ? 'restrict' : 'restore')
</script>
<template>
  <PageHead><el-button :icon="Download" @click="grid.download()">导出</el-button></PageHead>
  <DataGrid
    ref="grid"
    :rows="rows"
    :cols="cols"
    :query="query"
    :filters="filters"
    :export-cols="csv"
    placeholder="搜索姓名、账号、手机号、球房或订单号"
  >
    <template #name="{ row }">
      <div class="inline">
        <el-avatar>{{ row.name[0] }}</el-avatar>
        <div>
          <b>{{ row.name }}</b>
          <small class="sub">{{ row.id }}</small>
        </div>
      </div>
    </template>
    <template #phone="{ row, value }">
      {{ value }}
      <small class="sub">{{ row.source }}</small>
    </template>
    <template #role="{ row }">
      {{ row.role }}
      <router-link v-if="row.club" class="sub link" :to="'/1-0/' + row.clubId">
        {{ row.club }}
      </router-link>
    </template>
    <template #games="{ row, value }">
      {{ value }} {{ row.profile ? '局' : '' }}
      <small v-if="row.profile" class="sub">单杆最高 {{ row.profile.highest }} 分</small>
    </template>
    <template #paid="{ row, value }">
      <b>{{ value }}</b>
      <small class="sub">{{ row.orders.length }} 笔订单</small>
    </template>
    <template #invites="{ row, value }">
      约球 {{ value }} 次
      <small class="sub">纠错 {{ row.feedback.length }} 条</small>
    </template>
    <template #actions="{ row }">
      <el-button type="primary" link @click="show(row)">详情</el-button>
      <el-button link type="primary" @click="action = { user: row, action: 'memo' }">备注</el-button>
      <el-button
        link
        :type="row.status === '正常' ? 'danger' : 'primary'"
        @click="action = { user: row, action: operate(row) }"
      >
        {{ row.status === '正常' ? '限制' : '恢复' }}
      </el-button>
    </template>
  </DataGrid>
  <FormModal v-if="user" title="用户详情" :width="880" @close="selected = ''">
    <div class="stack">
      <div class="row">
        <div class="inline">
          <el-avatar :size="48">{{ user.name[0] }}</el-avatar>
          <div>
            <h2>{{ user.name }}</h2>
            <small>{{ user.id }}</small>
          </div>
        </div>
        <div>
          {{ mask(user.phone) }}
          <small class="sub">来源 · {{ user.source }}</small>
        </div>
        <div>
          {{ user.role }}　
          <BadgeState :value="user.status" />
        </div>
        <div class="inline">
          <el-button @click="action = { user, action: 'memo' }">备注</el-button>
          <el-button @click="action = { user, action: operate(user) }">
            {{ user.status === '正常' ? '限制' : '恢复' }}
          </el-button>
        </div>
      </div>
      <div v-if="user.reason" class="warn">限制原因　{{ user.reason }}</div>
      <p v-if="user.memo" class="pale">最新备注　{{ user.memo }}</p>
      <div class="note four">
        <div
          v-for="[label, value] in [
            ['历史有效局数', user.profile ? user.profile.games + ' 局' : '—'],
            ['单杆最高', user.profile ? user.profile.highest + ' 分' : '—'],
            ['已确认消费', money(user.paid)],
            ['管理球房', Number(!!user.club) + ' 家'],
          ]"
          :key="label"
        >
          <small>{{ label }}</small>
          <strong class="kpi">{{ value }}</strong>
        </div>
      </div>
      <el-tabs class="user-tabs" v-model="tab">
        <el-tab-pane
          v-for="([name], key) in tabs"
          :key="key"
          :label="
            name +
            ' ' +
            (key === 'club' ? Number(!!user.club) : user[key].length) +
            (key === 'matches' ? ' 场' : '')
          "
          :name="key"
        />
      </el-tabs>
      <template v-if="tab === 'club'">
        <div class="row" v-if="user.club">
          <router-link :to="'/1-0/' + user.clubId">{{ user.club }}</router-link>
          {{ user.status === '正常' ? '权限可用' : '权限受限' }}
          <el-button @click="action = { user, action: 'revoke' }">移除授权</el-button>
        </div>
        <div class="row" v-else>
          尚未获得球房管理员授权
          <el-button
            type="primary"
            :disabled="user.status !== '正常'"
            @click="action = { user, action: 'grant' }"
          >
            授权管理球房
          </el-button>
        </div>
      </template>
      <DataGrid v-else :key="tab" :rows="user[tab]" :cols="tabs[tab][1]" simple>
        <template #id="{ value }">
          <el-button v-if="tab === 'matches'" type="primary" link @click="match = value">
            {{ value }}
          </el-button>
          <span v-else>{{ value }}</span>
        </template>
      </DataGrid>
      <small v-if="tab === 'orders'">已确认消费只计已支付或已核对的套餐订单，扣除已退款订单。</small>
    </div>
  </FormModal>
  <UserAction v-if="action" v-bind="action" @close="action = null" />
  <FormModal v-if="match" :title="'场次详情 · ' + match" :width="730" @close="match = ''">
    <MatchPanel :id="match" />
  </FormModal>
</template>
<style scoped>
.user-tabs :deep(.el-tabs__header) {
  margin: 0;
}
.el-avatar {
  color: var(--blue);
  background: #edf4ff;
  font-weight: 600;
}
.kpi {
  font-size: 19px;
  margin: 0;
  color: var(--navy);
}
</style>
