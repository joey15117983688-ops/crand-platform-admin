<script setup>
import { computed } from 'vue'
import { cols } from '../domain/catalog'
import { db, person, find, clubName } from '../store'
const props = defineProps({ kind: String, row: Object })
const history = computed(() =>
  db.logs.filter((l) => l.target === props.kind && l.targetId === props.row.id),
)
const source = computed(() => find('devices', props.row.ref || props.row.deviceId || props.row.source))
const purchase = computed(() => find('purchases', props.row.purchaseId))
</script>
<template>
  <div class="stack">
    <el-descriptions border :column="1" size="small" v-if="kind !== 'matches'">
      <el-descriptions-item
        v-for="[k, label, , get] in cols[kind]"
        :key="k"
        :label="label"
        label-width="125px"
      >
        <span style="white-space: pre-line">{{ get ? get(row) : row[k] }}</span>
      </el-descriptions-item>
      <el-descriptions-item
        v-for="[k, label] in [
          ['userId', '账号'],
          ['decision', '复核结论'],
          ['resolvedAt', '处理时间'],
          ['sentAt', '消息发送时间'],
          ['basis', '内部依据'],
          ['result', '处理结果'],
          ['note', '说明'],
          ['reply', '回复'],
          ['advice', '排查建议'],
          ['settled', '到账日期'],
          ['confirmed', '球房确认日期'],
        ].filter(([k]) => row[k])"
        :label="label"
        :key="k"
      >
        {{ row[k] }}
      </el-descriptions-item>
    </el-descriptions>
    <FeedbackReplay v-if="kind === 'feedback'" :row="row" />
    <MatchPanel
      v-if="['matches', 'corrections'].includes(kind)"
      :id="row.matchId || row.id"
      :frame="row.frame"
      :shot="row.shot"
    />
    <template v-if="kind === 'diagnostics' || kind === 'alerts' || kind === 'reports'">
      <p class="note" v-if="kind === 'reports' && source?.binding !== row.binding">
        该报表属于历史分配记录，不参与当前巡检。
      </p>
      <MatchPanel v-if="find('matches', row.ref)" :id="row.ref" />
      <p v-if="source">
        {{ clubName(source.clubId) }} · {{ source.network }} · 最近心跳 {{ source.heartbeat }}
      </p>
      <p
        v-for="log in db.logs.filter(
          (l) =>
            l.targetId !== row.id &&
            (l.targetId === source?.id ||
              db.alerts.some((a) => a.source === source?.id && l.targetId === a.id) ||
              db.reports.some((a) => a.deviceId === source?.id && l.targetId === a.id) ||
              db.corrections.some((a) => a.matchId === row.ref && l.targetId === a.id)),
        )"
        :key="log.id"
      >
        {{ log.time }} · {{ log.action }}　{{ log.note }}
      </p>
    </template>
    <AdPreview v-if="kind === 'ads'" :url="row.url" :mime="row.mime" />
    <div v-if="kind === 'deliveries'">
      <p v-if="row.status === '同步失败'" class="note">
        {{
          source?.clubId !== row.clubId
            ? '设备已移出原球房，请核对投放范围'
            : source.disabled
              ? '已停用，请先启用设备'
              : source.network !== '在线'
                ? '主机离线或尚未连接，恢复后再补发'
                : '主机在线，请核对电视端网络和素材格式。'
        }}
      </p>
      <b>同步历史</b>
      <p class="line" v-for="(a, i) in row.attempts" :key="i">
        {{ a.time }}　{{ a.action }}　{{ a.result }}　{{ a.reason }}
      </p>
    </div>
    <div v-if="kind === 'shares'" v-for="q in row.questions" :key="q.time" class="note">
      <b>球房异议 · {{ q.time }}</b>
      <p>{{ q.question }}</p>
      <p>{{ q.reply ? '平台回复　' + (q.repliedAt || '') + '　' + q.reply : '待回复' }}</p>
    </div>
    <div class="note" v-if="kind === 'refunds' && purchase">
      关联订单　{{ person(purchase.userId) }} · {{ purchase.product }} · {{ purchase.method }} ·
      {{ purchase.status }}
    </div>
    <template v-if="kind === 'purchases'">
      <p v-for="refund in db.refunds.filter((r) => r.purchaseId === row.id)" :key="refund.id">
        {{ refund.id }} · {{ refund.reason }} · {{ refund.status }}
      </p>
    </template>
    <div v-if="history.length">
      <h3>操作记录</h3>
      <p class="line" v-for="h in history" :key="h.id">
        {{ h.time }}　{{ h.actor }}　{{ h.action }}　{{ h.note }}
      </p>
    </div>
  </div>
</template>
