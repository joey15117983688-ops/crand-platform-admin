<script setup>
import { reactive, ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { db, commit, person, clubName, listOptions, find, session } from '../store'
import { units } from '../domain/catalog'
import { resources, ops } from '../api/contract'
import { requireThat } from '../api/check'
import { today, cents, money, split } from '../domain/billing'
const props = defineProps({ kind: String, row: Object, action: String, title: String, extra: Object })
defineEmits(['close'])
const { kind: k, row: r, action: key } = props
const editing = key.endsWith('Update'),
  form = editing || key.endsWith('Create')
const fields = ops[key].body.properties
const upload = ref(),
  preview = ref(false)
const initial = {
  freeMb: 0,
  year: Number(today().slice(0, 4)),
  date: today(),
  threshold: k === 'annual' ? 20 : 1,
  scope: '全平台',
  open: '10:00',
  close: '02:00',
  sort: db.categories.length + 1,
  clubIds: [],
  days: 30,
  rate: '',
  recipient: session.value.name,
}
const f = reactive(
  Object.fromEntries(
    Object.entries(fields).map(([name, def]) => [
      name,
      props.extra?.[name] ??
        (editing || key === 'adjust' ? r[name] : undefined) ??
        initial[name] ??
        (name === 'decision' ? '' : def.enum?.[0]) ??
        '',
    ]),
  ),
)
if (editing && k === 'packages') f.price = String(f.price / 100)
if (editing && k === 'reports') f.freeMb = Number((f.freeMb / 1024).toFixed(2))
if (editing && k === 'ads' && r.status !== '投放中') f.end = ''
if (key === 'adjust' && r.rate != null) f.rate = String(r.rate / 100)
const labels = {
  name: { categories: '纠错项名称', packages: '套餐名称', ads: '广告素材名称' }[k],
  description: '说明',
  sort: '显示顺序',
  deviceId: '设备编号',
  date: key === 'settle' ? '实际到账日期' : '检测日期',
  vision: '视觉检测',
  storage: '存储检测',
  freeMb: '剩余空间（GB）',
  condition: '通知条件',
  recipient: '接收人',
  channel: '通知方式',
  year: '年度',
  scope: '统计范围',
  metric: '荣誉指标',
  title: '标题',
  audience: '接收范围',
  content: k === 'notices' ? '正文' : '权益内容',
  clubIds: '投放球房',
  end: '下架时间',
  price: '售价（元）',
  days: '有效期（天）',
  open: '开始营业',
  close: '结束营业',
  clubId: '球房',
  host: '发起人',
  guest: '约球对象',
  time: '开始时间',
  status: k === 'categories' ? '状态' : '约球进度',
  decision: '复核结论',
  final: '最终结果',
  basis: '复核依据（仅内部可见）',
  result: key === 'recheck' ? '复检结果' : '处理结果（客户可见）',
  reply: '回复内容',
  note:
    key === 'review'
      ? '复核依据'
      : key === 'recheck'
        ? '复检说明'
        : fields.note?.minLength === 0
          ? '操作说明（选填）'
          : '处理说明',
  rate: '本期球房分润比例（%）',
}
const show = computed(() =>
  Object.keys(fields).filter(
    (name) =>
      !['published', 'enabled', 'approved', 'url', 'fileName', 'mime'].includes(name) &&
      (name !== 'freeMb' || f.storage === '空间不足'),
  ),
)
const rates = computed(() => {
  try {
    const v = cents(f.rate)
    return v > 10000 ? null : split(r.cents, v)
  } catch {
    return null
  }
})
const who = (id) => ({ label: person(id) + ' · ' + id, value: id })
const options = computed(() => {
  const ids = [
    ...new Set([...db.users.map((p) => p.id), ...db.invites.flatMap((v) => [v.host, v.guest])]),
  ].filter((id) => id === r?.host || id === r?.guest || find('users', id)?.status !== '已限制')
  const clubs = listOptions('clubs')
  return {
    host: ids.map(who),
    guest: ids.map(who),
    clubIds: clubs,
    clubId:
      k === 'venues'
        ? clubs.filter((o) => o.value === r?.clubId || !db.venues.some((v) => v.clubId === o.value))
        : db.venues
            .filter((v) => v.status === '已发布' || v.clubId === r?.clubId)
            .map((v) => ({ label: clubName(v.clubId), value: v.clubId })),
    scope: ['全平台', ...db.clubs.map((c) => c.name)],
    audience: ['全部球房', '全部球员', ...db.clubs.map((c) => c.name)],
    recipient: [
      ...new Set([
        session.value.name,
        ...db.notifications.map((n) => n.recipient),
        ...db.clubs.map((c) => c.contact),
        ...db.orders.map((o) => o.sales),
        ...db.users.filter((u) => u.clubId && u.status === '正常').map((u) => u.name),
      ]),
    ],
    deviceId: db.devices.map((d) => ({ label: d.id + ' · ' + clubName(d.clubId), value: d.id })),
  }
})
const venue = computed(() => db.venues.find((v) => v.clubId === f.clubId))
const disabled = (n) =>
  (editing &&
    ((k === 'reports' && ['deviceId', 'date'].includes(n)) || (k === 'venues' && n === 'clubId'))) ||
  (n === 'final' && f.decision !== '修改结论')
watch(
  () => f.decision,
  (d) => {
    if (key === 'review') f.final = d === '同意更正' ? r.requested : d === '驳回更正' ? r.original : ''
  },
)
watch(
  () => f.condition,
  () => {
    if (form && k === 'notifications') f.threshold = undefined
  },
)
const tips = {
  review: '保存结论和依据，比分和球员统计保持原值。',
  resolve: '处理结果将通过小程序消息中心通知客户。请勿在结果中填写内部依据。',
  recheck: '仍有异常时保留预警。确认全部正常后才更新巡检结果。',
  notificationsCreate: '新增通知默认停用。请核对触发条件和渠道后启用。',
  venuesCreate: '保存后为草稿，发布后该球房开放约球。',
  noticesUpdate: '修改公告后须重新发布。',
  settle: '仅记录已到账的分润，不发起转账。',
  retry: '补发后按电视端回执判断同步状态。',
  adjust: '本次调整只影响当前账期，对账后锁定。',
  reconcile: '对账后将锁定本期比例和金额。',
  refund: props.extra?.approved
    ? '请核对退款金额和原支付订单，同意后不可重复提交。'
    : '驳回后原订单和权益保持不变。',
}
const reviewing = ['resolve', 'review'].includes(key)
const title = form
  ? editing
    ? '编辑' + resources[k].title
    : props.title
  : key === 'refund'
    ? props.title
    : ops[key].title
const ok = form
  ? k === 'ads'
    ? editing
      ? '保存修改'
      : '发布广告'
    : k === 'notices'
      ? '保存草稿'
      : '保存'
  : key === 'recheck'
    ? '保存复检结果'
    : key === 'resolve'
      ? '完成处理'
      : props.title.startsWith('确认')
        ? props.title
        : '确认' + props.title
function pick(file) {
  upload.value = file.raw
}
async function save() {
  const body = { ...f }
  if (k === 'ads' && form) {
    if (upload.value) {
      const file = upload.value
      requireThat(
        /^(image|video)\//.test(file.type) && file.size > 0 && file.size <= 50 * 1024 * 1024,
        '请选择 50 MiB 以内的非空图片或视频',
      )
      const data = new FormData()
      data.append('file', file)
      const media = await commit('upload', data)
      Object.assign(body, media)
      Object.assign(f, media)
      upload.value = null
    }
    requireThat(body.url, '请先上传广告素材')
  }
  if (key === 'adjust') body.rate = cents(f.rate, '比例')
  if (k === 'reports' && form)
    body.freeMb = f.storage === '空间不足' ? Math.round((cents(f.freeMb, '空间') * 1024) / 100) : 0
  if (k === 'packages' && form) body.price = cents(f.price, '售价')
  if (key === 'retry') {
    const result = await commit(key, body, r, '')
    const last = find('deliveries', r.id)?.attempts.at(-1)
    if (last?.result === '同步失败') ElMessage.warning('补发失败 · ' + last.reason)
    else ElMessage.success(last?.result === '已同步' ? '已同步' : '已提交补发')
    return result
  }
  return commit(key, body, r, form ? '保存成功' : '操作已提交')
}
</script>
<template>
  <FormModal
    :title="title"
    :submit="save"
    :ok="ok"
    :width="reviewing ? 1000 : form ? 610 : 670"
    @close="$emit('close')"
  >
    <div :class="{ reviewing }">
      <div v-if="reviewing" class="stack">
        <div class="note">
          <b>{{ r.matchId }}</b>
          　{{
            key === 'review'
              ? r.event
              : r.type + ' · ' + r.user + ' · 第 ' + r.frame + ' 局 · 第 ' + r.shot + ' 杆'
          }}
          <p v-if="key === 'review'">原判 {{ r.original }}　申请 {{ r.requested }}</p>
        </div>
        <FeedbackReplay v-if="key === 'resolve'" :row="r" />
        <MatchPanel v-else :id="r.matchId" :frame="r.frame" :shot="r.shot" />
      </div>
      <div>
        <div v-if="!form && !reviewing" class="context"><RecordInfo :kind="k" :row="r" /></div>
        <el-alert v-if="tips[key]" :closable="false" :title="tips[key]" type="info" show-icon />
        <template v-if="form && k === 'ads'">
          <AdPreview :url="f.url" :mime="f.mime" :file="upload" />
          <el-form-item label="广告素材" required>
            <el-upload
              :auto-upload="false"
              :show-file-list="false"
              accept="image/*,video/*"
              :on-change="pick"
            >
              <el-button>{{ f.url || upload ? '更换素材' : '上传图片或视频' }}</el-button>
            </el-upload>
            　{{ upload?.name || f.fileName || '建议使用 16:9 横版素材' }}
          </el-form-item>
        </template>
        <p class="muted" v-if="form && k === 'notices'">发布人　{{ r?.actor || session.name }}</p>
        <p class="muted" v-if="form && k === 'venues' && !options.clubId.length">
          所有球房均已添加，请在列表中编辑或重新发布。
        </p>
        <div class="two">
          <el-form-item
            v-for="n in show"
            :key="n"
            :required="fields[n].minLength !== 0"
            :class="{
              wide:
                [
                  'note',
                  'description',
                  'content',
                  'basis',
                  'result',
                  'reply',
                  'title',
                  'audience',
                  'clubIds',
                  'deviceId',
                ].includes(n) || show.length === 1,
            }"
            :label="
              n === 'threshold'
                ? k === 'annual'
                  ? '参榜门槛（局）'
                  : '触发阈值（' + units[f.condition] + '）'
                : labels[n]
            "
          >
            <el-select
              v-if="options[n] || fields[n].enum"
              v-model="f[n]"
              :disabled="disabled(n)"
              filterable
              :multiple="n === 'clubIds'"
              collapse-tags
              collapse-tags-tooltip
              :max-collapse-tags="3"
              :placeholder="'请选择' + labels[n]"
            >
              <el-option
                v-for="opt in options[n] || fields[n].enum"
                :key="opt.value ?? opt"
                :label="opt.label ?? opt"
                :value="opt.value ?? opt"
              />
            </el-select>
            <el-date-picker
              v-else-if="n === 'date'"
              v-model="f[n]"
              type="date"
              :disabled="disabled(n)"
              :disabled-date="(d) => dayjs(d).format('YYYY-MM-DD') > today()"
              value-format="YYYY-MM-DD"
            />
            <el-date-picker
              v-else-if="n === 'end' || n === 'time'"
              v-model="f[n]"
              type="datetime"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm"
            />
            <el-time-picker
              v-else-if="n === 'open' || n === 'close'"
              v-model="f[n]"
              format="HH:mm"
              value-format="HH:mm"
            />
            <el-input-number
              v-else-if="fields[n].type === 'integer' && !['rate', 'freeMb', 'price'].includes(n)"
              v-model="f[n]"
              :precision="0"
              :min="fields[n].minimum"
              :max="n === 'sort' ? db.categories.length + (editing ? 0 : 1) : fields[n].maximum"
            />
            <el-input
              v-else-if="['note', 'reply', 'content', 'basis', 'result', 'description'].includes(n)"
              v-model.trim="f[n]"
              type="textarea"
              :maxlength="fields[n].maxLength"
              show-word-limit
              :rows="n === 'content' ? 5 : 3"
            />
            <el-input
              v-else
              v-model.trim="f[n]"
              :disabled="disabled(n)"
              :maxlength="fields[n].maxLength"
            />
            <el-button
              v-if="n === 'clubIds'"
              type="primary"
              link
              @click="f.clubIds = f.clubIds.length === db.clubs.length ? [] : db.clubs.map((c) => c.id)"
            >
              {{ f.clubIds.length === db.clubs.length ? '取消全选' : '全选球房' }} · 已选
              {{ f.clubIds.length }} 家
            </el-button>
          </el-form-item>
        </div>
        <el-button
          v-if="key === 'adjust' && r.base != null"
          type="primary"
          link
          @click="f.rate = String(r.base / 100)"
        >
          恢复默认比例
        </el-button>
        <p v-if="key === 'adjust' && rates != null" class="note">
          球房分润 {{ money(rates) }}　平台分润 {{ money(r.cents - rates) }}
        </p>
        <p v-if="form && k === 'notifications'" class="note">
          {{ f.condition === '存储不足' ? '剩余空间低于' : '达到' }} {{ f.threshold }}
          {{ units[f.condition] }} 时通知 {{ f.recipient || '所选接收人' }}。
        </p>
        <p v-if="k === 'invites' && venue" class="note">
          营业时间　{{ venue.open }} 至 {{ venue.open >= venue.close ? '次日' : '' }}{{ venue.close }}
        </p>
        <div v-if="form && k === 'notices'">
          <el-button type="primary" link @click="preview = !preview">
            {{ preview ? '收起预览' : '预览公告' }}
          </el-button>
          <article class="pale" v-if="preview">
            <h3>{{ f.title }}</h3>
            <small>{{ f.audience }}</small>
            <p style="white-space: pre-wrap">{{ f.content }}</p>
          </article>
        </div>
      </div>
    </div>
  </FormModal>
</template>
<style scoped>
.reviewing .two {
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 880px) {
  .reviewing {
    display: grid;
    align-items: start;
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    gap: 24px;
  }
  .reviewing :deep(video) {
    width: 100%;
    max-height: 32vh;
  }
}
.wide {
  grid-column: 1/-1;
}
.context {
  margin-bottom: 14px;
}
</style>
