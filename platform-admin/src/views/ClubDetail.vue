<script setup>
import { computed, ref, watch } from 'vue'
import { Plus, ArrowLeft, Location, Phone, User, Coin } from '@element-plus/icons-vue'
import { useRoute } from 'vue-router'
import { db, region, find, confirm, perform, loading, asOf } from '../store'
import { money, clubInfo, pct, mask, sum } from '../domain/billing'
const route = useRoute(),
  dialog = ref(''),
  selection = ref(''),
  device = ref('')
const c = computed(() => {
  const r = find('clubs', route.params.id)
  return r && clubInfo(db, r, asOf.value)
})
const o = computed(() => c.value?.orders.find((v) => v.id === selection.value) || c.value?.orders[0])
watch(
  o,
  (value) => {
    if (value && selection.value !== value.id) selection.value = value.id
  },
  { immediate: true },
)
const bills = computed(() =>
  c.value?.orders.flatMap((order) => {
    const entries = order.unpaid.filter((b) => b.date <= asOf.value)
    if (!entries.length)
      entries.push(
        order.next || { date: c.value.receipts.find((p) => p.orderId === order.id)?.date, left: 0 },
      )
    return entries.map((b) => ({
      id: order.id,
      ...b,
      status: !b.left ? '已付清' : b.days ? '已逾期' : b.date === asOf.value ? '今日应收' : '下期应收',
    }))
  }),
)
function select(id, modal = '') {
  selection.value = id
  dialog.value = modal
}
async function disable(r) {
  if (
    await confirm(
      '确认' +
        (r.disabled ? '启用' : '停用') +
        '设备 ' +
        r.id +
        '？' +
        (r.disabled ? '启用后恢复原激活状态。' : '停用后无法使用或激活。') +
        '设备仍占分配名额，激活记录和计费保持不变。',
    )
  )
    await perform('disable', { disabled: !r.disabled }, r)
}
const sectionTitle = { receipts: '收款记录', due: '应收明细', all: '订单详情' }
const active = (d) => (d.activatedAt ? '已激活' : '待激活')
const sortedDevices = computed(() =>
  [...c.value.devices].sort(
    (a, b) =>
      Number(!!a.activatedAt) - Number(!!b.activatedAt) ||
      a.id.localeCompare(b.id, 'zh', { numeric: true }),
  ),
)
const dueNow = computed(() => o.value?.unpaid.filter((b) => b.date <= asOf.value) || [])
const payDay = computed(() => Number(o.value?.start.slice(-2)))
</script>
<template>
  <router-link to="/1-0" class="inline muted">
    <el-icon><ArrowLeft /></el-icon>
    球房管理
  </router-link>
  <div v-if="c" class="stack room">
    <div class="row">
      <h1>{{ c.name }}</h1>
      <div class="inline">
        <el-button @click="dialog = 'edit'">编辑资料</el-button>
        <el-button type="primary" :icon="Plus" @click="dialog = 'new'">新建订单</el-button>
      </div>
    </div>
    <div class="card pad profile">
      <div
        v-for="[ic, label, v] of [
          [Location, '球房地址', region(c) + ' ' + c.address],
          [Phone, '联系人', c.contact + '　' + mask(c.phone)],
          [User, '球房管理员', c.managers.map((m) => m.name).join('、') || '未配置'],
          [Coin, '默认销售分润比例', pct(c.rate)],
        ]"
        :key="label"
        class="inline"
      >
        <el-icon><component :is="ic" /></el-icon>
        <div>
          <small>{{ label }}</small>
          <p>
            {{ v }}
            <el-button link type="primary" v-if="label === '球房管理员'" @click="dialog = 'admins'">
              配置管理员
            </el-button>
          </p>
        </div>
      </div>
    </div>
    <div class="summary">
      <div class="card pad">
        <div class="matrix muted">
          <span>购买方式</span>
          <span>合作订单</span>
          <span>订单设备</span>
        </div>
        <div class="matrix line">
          <b>合计</b>
          <strong>
            {{ c.orders.length }}
            <small>笔</small>
          </strong>
          <strong>
            {{ c.quota }}
            <small>台</small>
          </strong>
        </div>
        <div class="matrix" v-for="k in ['租赁', '买断']" :key="k">
          <span>{{ k }}</span>
          <span>{{ c.orders.filter((r) => r.kind === k).length }} 笔</span>
          <span>
            {{
              sum(
                c.orders.filter((r) => r.kind === k),
                'quantity',
              )
            }}
            台
          </span>
        </div>
      </div>
      <div class="card pad">
        <div class="pair">
          <div>
            <small>已分配设备</small>
            <strong class="kpi link">
              {{ c.assigned }}
              <small>台</small>
            </strong>
          </div>
          <div>
            <small>待分配</small>
            <strong class="kpi">
              {{ c.free }}
              <small>台</small>
            </strong>
          </div>
        </div>
        <el-progress
          :show-text="false"
          :stroke-width="7"
          :percentage="c.quota ? Math.min(100, (100 * c.assigned) / c.quota) : 0"
        />
        <div class="pair">
          <span class="positive">已激活 {{ c.active }} 台</span>
          <span class="warn">待激活 {{ c.pending }} 台</span>
        </div>
        <p class="muted" v-if="c.disabled">其中已停用 {{ c.disabled }} 台，仍计入分配</p>
        <p class="danger" v-if="c.excess">已超出订单数量 {{ c.excess }} 台</p>
      </div>
      <div class="card pad bills">
        <div class="pair line">
          <div>
            <div class="inline">
              <small>当前应收合计</small>
              <el-button v-if="o" type="primary" link @click="dialog = 'due'">查看应收</el-button>
            </div>
            <b class="kpi warn">{{ money(c.due) }}</b>
          </div>
          <div>
            <div class="inline">
              <small>累计实收 · {{ c.receipts.length }} 笔</small>
              <el-button v-if="o" type="primary" link @click="dialog = 'receipts'">收款记录</el-button>
            </div>
            <b class="kpi">{{ money(c.paid) }}</b>
          </div>
        </div>
        <div class="due-list">
          <div
            class="due"
            v-for="b in bills"
            :key="b.id + b.date"
            :class="
              b.days
                ? 'danger'
                : b.status === '已付清'
                  ? 'positive'
                  : b.status === '今日应收'
                    ? 'warn'
                    : 'link'
            "
          >
            <el-button link type="primary" @click="select(b.id, 'due')">{{ b.id }}</el-button>
            <span class="muted">{{ b.date }}</span>
            <span>{{ b.status }}</span>
            <b>{{ money(b.left) }}</b>
          </div>
        </div>
        <div class="row" :class="c.overdue ? 'danger' : 'positive'">
          <span>其中逾期</span>
          <b>{{ money(c.overdue) }}</b>
        </div>
      </div>
    </div>
    <section class="card pad stack">
      <div class="row">
        <h2>
          订单与收款　
          <small>{{ c.orders.length }} 笔</small>
        </h2>
        <el-radio-group
          v-if="o && c.orders.length <= 3 && c.orders.length > 1"
          :model-value="o.id"
          @change="(v) => select(v)"
        >
          <el-radio-button v-for="order in c.orders" :key="order.id" :value="order.id">
            <span>{{ order.id }}</span>
            · {{ order.kind }} {{ order.quantity }} 台
          </el-radio-button>
        </el-radio-group>
        <el-select
          v-else-if="c.orders.length >= 4"
          style="width: 220px"
          :model-value="o.id"
          @change="(v) => select(v)"
        >
          <el-option
            v-for="order in c.orders"
            :key="order.id"
            :value="order.id"
            :label="order.id + ' · ' + order.kind + ' ' + order.quantity + ' 台'"
          />
        </el-select>
      </div>
      <template v-if="o">
        <div class="row pale">
          <div class="inline">
            <b>{{ o.id }}</b>
            <BadgeState :value="o.state" />
            <span>{{ o.kind }} · {{ o.quantity }} 台</span>
            <small>销售 · {{ o.sales }}</small>
          </div>
          <div class="inline">
            <el-button type="primary" link @click="dialog = 'all'">订单详情</el-button>
            <el-button type="primary" link @click="dialog = 'due'">应收明细</el-button>
            <el-button type="primary" link @click="dialog = 'receipts'">
              收款记录（{{ o.payments.length }}）
            </el-button>
            <el-button type="primary" link @click="dialog = 'order'">编辑订单</el-button>
          </div>
        </div>
        <div class="four">
          <div>
            <small>{{ o.cycle ? '起租日 / 到期日' : '销售日期' }}</small>
            <p>{{ o.start }} {{ o.end ? ' 至 ' + o.end : '' }}</p>
            <small v-if="o.cycle">
              {{ o.cycle }} · {{ o.months }} 个月
              <span v-if="o.cycle === '月付'">
                · 每月 {{ payDay }} 日{{ payDay > 28 ? '（短月取月末）' : '' }}
              </span>
            </small>
          </div>
          <div>
            <small>{{ o.cycle ? '月租金 / 押金' : '买断总价' }}</small>
            <p>{{ money(o.price) }} {{ o.cycle ? ' / ' + money(o.deposit) : '' }}</p>
            <small>整单应收 {{ money(o.total) }}</small>
          </div>
          <div>
            <small>当前应收</small>
            <p :class="o.overdue ? 'danger' : 'warn'">{{ money(o.due) }}</p>
            <small v-if="dueNow.length" :class="o.overdue ? 'danger' : 'warn'">
              {{ dueNow.length > 1 ? '最早 ' : '' }}{{ dueNow[0].date }} 到期{{
                dueNow.length > 1 ? ' · 共 ' + dueNow.length + ' 期' : ''
              }}
            </small>
            <small class="sub" v-if="o.next">下期 {{ o.next.date }} · {{ money(o.next.left) }}</small>
          </div>
          <div>
            <small>本单累计实收</small>
            <p>{{ money(o.paid) }}</p>
            <small>剩余 {{ money(o.remaining) }} · 已付 {{ o.complete }}/{{ o.bills.length }} 期</small>
          </div>
        </div>
      </template>
      <p v-else class="muted">暂无设备订单。新建订单后即可分配设备。</p>
    </section>
    <DataGrid
      simple
      :rows="sortedDevices"
      :cols="[
        ['id', '设备编号', 170],
        ['status', '激活状态', 130, active],
        ['activatedAt', '激活时间', 180, (d) => d.activatedAt || '—'],
        ['network', '连接状态', 120, (d) => (d.disabled ? '已停用' : d.network)],
      ]"
      empty="暂无分配设备"
      :actions="100"
    >
      <template #extra>
        <div class="row pad">
          <h2>
            球房设备　
            <small>{{ c.assigned }} 台 · 已激活 {{ c.active }} 台</small>
          </h2>
          <div class="inline">
            <small v-if="!c.quota">请先新建订单</small>
            <el-button :disabled="!c.quota" size="small" type="primary" @click="dialog = 'assign'">
              分配设备
            </el-button>
          </div>
        </div>
      </template>
      <template #id="{ row }">
        <el-button link type="primary" @click="device = row.id">{{ row.id }}</el-button>
        <BadgeState v-if="row.disabled" value="已停用" />
      </template>
      <template #actions="{ row }">
        <el-button link type="primary" @click="disable(row)">
          {{ row.disabled ? '启用' : '停用' }}
        </el-button>
      </template>
    </DataGrid>
    <ClubEdit
      v-if="['admins', 'edit'].includes(dialog)"
      :admins="dialog === 'admins'"
      :club="c"
      @close="dialog = ''"
    />
    <AssignDevices v-if="dialog === 'assign'" :club="c" @close="dialog = ''" />
    <DeviceDetail v-if="device" :id="device" @close="device = ''" />
    <OrderForm
      v-if="['new', 'order'].includes(dialog)"
      :club="c"
      :order="dialog === 'new' ? null : o"
      @saved="select"
      @close="dialog = ''"
    />
    <FormModal
      v-if="sectionTitle[dialog] && o"
      :title="sectionTitle[dialog] + ' · ' + o.id"
      :width="760"
      @close="dialog = ''"
    >
      <div class="stack" :key="o.id">
        <el-select v-if="c.orders.length > 1" v-model="selection" aria-label="切换订单">
          <el-option
            v-for="entry in c.orders"
            :key="entry.id"
            :value="entry.id"
            :label="
              entry.id +
              ' · ' +
              entry.kind +
              ' ' +
              entry.quantity +
              ' 台 · ' +
              entry.start +
              ' · 实收 ' +
              money(entry.paid)
            "
          />
        </el-select>
        <div class="row">
          <b>{{ c.name }} · {{ o.kind }} {{ o.quantity }} 台</b>
          <BadgeState :value="o.state" />
        </div>
        <div class="note row">
          应收合计 {{ money(o.total) }}　实收 {{ money(o.paid) }}
          <span>当前应收 {{ money(o.due) }}　逾期 {{ money(o.overdue) }}</span>
        </div>
        <p v-if="dialog === 'all'">
          销售 {{ o.sales }}　{{ o.start }}
          {{
            o.end
              ? '至 ' +
                o.end +
                ' · ' +
                o.cycle +
                ' · 押金 ' +
                money(o.deposit) +
                ' · 月租 ' +
                money(o.price)
              : '买断'
          }}　{{ o.pricing === 'unit' ? '按单台填写计算' : '按总价填写' }}
        </p>
        <template v-if="dialog !== 'receipts'">
          <h3>{{ dialog === 'all' ? '付款计划' : '到期及下一期待收' }}</h3>
          <small v-if="dialog === 'due' && o.next">未到期金额不计入当前应收。</small>
          <DataGrid
            simple
            :rows="
              (dialog === 'all' ? o.bills : o.unpaid.filter((b) => b.date <= asOf || b === o.next)).map(
                (b) => ({ ...b, id: b.date }),
              )
            "
            :cols="[
              ['date', '付款日'],
              ['label', '款项', 155],
              ['gross', '应收', 105, (r) => money(r.gross)],
              ['paid', '实收', 105, (r) => money(r.paid)],
              ['left', '待收', 100, (r) => money(r.left)],
              [
                'status',
                '状态',
                115,
                (r) =>
                  !r.left
                    ? '已付清'
                    : r.days
                      ? '逾期 ' + r.days + ' 天'
                      : r.date === asOf
                        ? '今日到期'
                        : '未到期',
              ],
            ]"
            empty="该订单已结清"
          />
        </template>
        <template v-if="dialog !== 'due'">
          <h3>小程序收款记录</h3>
          <DataGrid
            simple
            :rows="c.receipts.filter((p) => p.orderId === o.id).map((p) => ({ ...p, id: p.receipt }))"
            :cols="[
              ['receipt', '缴费单号', 145],
              ['paidAt', '收款时间', 166, (p) => p.paidAt || p.date],
              ['cents', '实收', 115, (r) => money(r.cents)],
              ['method', '渠道'],
              ['breakdown', '抵扣明细', 160],
            ]"
            empty="暂无收款，用户在小程序支付成功后自动入账。"
          />
        </template>
      </div>
    </FormModal>
  </div>
  <el-empty v-else-if="!loading" description="该球房不存在" />
</template>
<style scoped>
.room {
  margin-top: 14px;
  gap: 18px;
}
.profile,
.summary {
  display: grid;
  gap: 14px;
}
.profile {
  grid-template-columns: 1.25fr 1fr 1fr 0.8fr;
}
.profile .inline {
  flex-wrap: nowrap;
  overflow-wrap: anywhere;
}
.profile .el-icon {
  background: #eef4ff;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  font-size: 17px;
  color: var(--blue);
}
.profile p,
.four p {
  margin-top: 5px;
}
.summary {
  grid-template-columns: 1fr 1fr 1.5fr;
}
.matrix,
.pair,
.due {
  display: grid;
  align-items: center;
  gap: 8px;
}
.matrix {
  grid-template-columns: 1fr 1fr 1fr;
  text-align: right;
  font-size: 13px;
}
.matrix > :first-child {
  text-align: left;
}
.matrix + .matrix {
  margin-top: 8px;
}
.matrix strong {
  font-size: 23px;
}
.pair {
  grid-template-columns: 1fr 1fr;
}
.pair.line {
  padding-top: 0;
}
.el-progress {
  margin: 12px 0 18px;
}
.bills .kpi {
  font-size: 20px;
}
.bills {
  font-size: 13px;
}
.due {
  grid-template-columns: 66px 86px 1fr auto;
  margin-bottom: 7px;
}
.due .el-button {
  justify-self: start;
}
.due-list {
  max-height: 115px;
  overflow: auto;
  margin: 9px 0;
}
.summary .card {
  container-type: inline-size;
}
@media (max-width: 1250px) {
  .summary {
    grid-template-columns: 1fr 1fr;
  }
  .bills {
    grid-column: 1/-1;
  }
  .profile {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 660px) {
  .profile,
  .summary {
    grid-template-columns: 1fr;
  }
  .due {
    font-size: 12px;
    grid-template-columns: 56px 77px 1fr auto;
    gap: 3px;
  }
  .bills .kpi {
    font-size: 16px;
  }
}
</style>
