<script setup>
import { computed, ref, watch } from 'vue'
import { Download, Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { db, clubName, commit, find, errorText, busy } from '../store'
import { request, demo } from '../api/client'
import { serialRange } from '../domain/serial'
const grid = ref(),
  detail = ref(''),
  start = ref(''),
  end = ref(''),
  dialog = ref(false),
  current = ref(''),
  img = ref(''),
  manual = ref(''),
  pending = ref(false)
const ids = computed(() => (start.value ? serialRange(start.value, end.value) : '请填写起始编号'))
const state = (r) => (r.activatedAt ? '已激活' : '未激活')
const record = computed(() => find('devices', current.value))
const labelState = (r) =>
  r.issued ? '待使用' : r.labelHistory || (r.activatedAt ? '历史激活' : '未生成')
function closeLabel() {
  current.value = img.value = manual.value = ''
}
watch(record, (d, old) => {
  if (old && img.value && (!d || !d.issued || d.disabled || d.binding !== old.binding)) closeLabel()
})
const cols = [
  ['id', '设备编号', 160],
  ['club', '球房', 180, (r) => clubName(r.clubId)],
  ['status', '激活状态', 155, state],
  ['label', '主机盒贴', 185, labelState],
]
const batch = computed(() => {
  const d = find('devices', current.value)
  return d?.batch ? db.devices.filter((x) => x.batch === d.batch) : []
})
const remaining = computed(() => batch.value.filter(canIssue))
const next = computed(() => {
  const i = batch.value.findIndex((d) => d.id === current.value)
  return [...batch.value.slice(i + 1), ...batch.value.slice(0, i)].find(canIssue)
})
function canIssue(r) {
  return !r.issued && !r.activatedAt && !r.disabled
}
async function register() {
  if (typeof ids.value === 'string') throw Error(ids.value)
  await commit('register', { ids: ids.value })
  grid.value.reset()
  start.value = end.value = ''
}
async function label(d, issue = false) {
  if (pending.value) return
  pending.value = true
  try {
    if (issue && canIssue(d)) await commit('issue', {}, d, '')
    else if (!d.issued || d.disabled || d.activatedAt) {
      img.value = manual.value = ''
      current.value = d.id
      return
    }
    const { payload, code: activationCode } = await request('label', { id: d.id })
    const { default: QR } = await import('qrcode')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 720
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 720, 720)
    const code = await QR.toCanvas(payload, { width: 520, margin: 3 })
    ctx.drawImage(code, 100, 60)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#10213b'
    ctx.font = 'bold 34px sans-serif'
    ctx.fillText('CRAND  ·  S8', 360, 58)
    ctx.fillText(d.id, 360, 640, 680)
    ctx.font = '24px sans-serif'
    ctx.fillText(demo ? '演示盒贴 · 不可用于真实主机' : '主机激活码 · 请妥善保管', 360, 689)
    if (!find('devices', d.id)?.issued || find('devices', d.id).disabled) throw Error('当前盒贴已失效')
    ctx.font = 'bold 24px monospace'
    ctx.fillText(activationCode, 360, 604, 670)
    manual.value = activationCode
    img.value = canvas.toDataURL()
    current.value = d.id
  } catch (e) {
    ElMessage.error(errorText(e))
  } finally {
    pending.value = false
  }
}
function print() {
  window.print()
}
</script>
<template>
  <PageHead>
    <el-button :icon="Download" @click="grid.download()">导出</el-button>
    <el-button type="primary" :icon="Plus" @click="dialog = true">登记设备</el-button>
  </PageHead>
  <DataGrid
    ref="grid"
    :rows="db.devices"
    :cols="cols"
    :export-cols="[
      ...cols,
      ['activatedAt', '激活时间'],
      ['disabled', '是否停用', 100, (d) => (d.disabled ? '是' : '否')],
    ]"
    :filters="[
      [
        'state',
        '全部激活状态',
        ['已激活', '未激活', '已停用'],
        (d, s) => (s === '已停用' ? d.disabled : state(d) === s),
      ],
    ]"
    placeholder="搜索设备编号或球房"
    :actions="95"
  >
    <template #id="{ value, row }">
      <b>{{ value }}</b>
      <BadgeState v-if="row.disabled" value="已停用" />
    </template>
    <template #club="{ row, value }">
      <router-link v-if="row.clubId" :to="'/1-0/' + row.clubId">{{ value }}</router-link>
      <span v-else>{{ value }}</span>
    </template>
    <template #status="{ value, row }">
      <BadgeState :value="value" />
      <small class="sub">{{ row.activatedAt }}</small>
    </template>
    <template #label="{ row, value }">
      <el-button
        v-if="canIssue(row)"
        type="primary"
        link
        :disabled="busy || pending"
        @click="label(row, true)"
      >
        {{ row.labelHistory === '需换新码' ? '生成新码' : '生成激活码' }}
      </el-button>
      <el-button type="primary" link :disabled="pending || busy" @click="label(row)">查看盒贴</el-button>
      <small v-if="!canIssue(row)" class="sub">{{ value }}</small>
    </template>
    <template #actions="{ row }">
      <el-button link type="primary" @click="detail = row.id">详情</el-button>
    </template>
  </DataGrid>
  <DeviceDetail v-if="detail" :id="detail" @close="detail = ''" />
  <FormModal v-if="dialog" title="登记设备" :submit="register" @close="dialog = false">
    <div class="two">
      <el-form-item label="起始编号" required>
        <el-input v-model.trim="start" maxlength="210" placeholder="例如 S8-01" />
      </el-form-item>
      <el-form-item label="结束编号（单台留空）">
        <el-input v-model.trim="end" maxlength="100" placeholder="例如 S8-10" />
      </el-form-item>
    </div>
    <p class="note">
      {{
        typeof ids === 'string'
          ? ids
          : '共 ' +
            ids.length +
            ' 台 · ' +
            ids.slice(0, 5).join('、') +
            (ids.length > 5 ? ' … ' + ids.at(-1) : '')
      }}
    </p>
    <p class="sub">每批最多 10,000 台。保存后逐台生成激活码，前往球房详情分配。</p>
  </FormModal>
  <FormModal v-if="record" title="主机盒贴" :width="470" @close="closeLabel">
    <div class="row">
      <b>{{ current }}</b>
      <small>{{ clubName(record.clubId) }}</small>
    </div>
    <template v-if="img">
      <img class="asset box-label" :src="img" :alt="current" />
      <p>
        一次性激活码　
        <code>{{ manual }}</code>
      </p>
      <small>请贴在对应主机上，分配后由球房工作人员在小程序扫码激活，使用后作废。</small>
      <p class="muted" v-if="batch.length">
        本批 {{ batch.length }} 台，剩余 {{ remaining.length }} 台可生成。{{
          next ? '下一台 ' + next.id : ''
        }}
      </p>
    </template>
    <div v-else class="pale">
      <p>一次性激活码　{{ record.disabled ? '已停用' : labelState(record) }}</p>
      <small>当前无可用盒贴，查看不会签发或消耗激活码。</small>
    </div>
    <template #actions>
      <el-button v-if="canIssue(record)" type="primary" :loading="pending" @click="label(record, true)">
        {{ record.labelHistory === '需换新码' ? '生成新码' : '生成激活码' }}
      </el-button>
      <a v-if="img" :href="img" :download="current + '.png'">下载盒贴</a>
      <el-button v-if="img" @click="print">打印盒贴</el-button>
      <el-button v-if="img && next" type="primary" :loading="pending" @click="label(next, true)">
        生成下一台
      </el-button>
    </template>
  </FormModal>
</template>
<style>
@media print {
  body * {
    visibility: hidden;
  }
  .box-label {
    visibility: visible !important;
    position: fixed;
    left: 0;
    top: 0;
    width: 70mm;
    height: 70mm;
  }
}
</style>
