<script setup>
import { reactive, computed } from 'vue'
import { commit } from '../store'
import { today, cents, cycles, balance, money, checkOrder } from '../domain/billing'
const props = defineProps({ club: Object, order: Object })
const emit = defineEmits(['close', 'saved'])
const o = props.order,
  locked = !!o?.payments.length
const divisor = o?.pricing === 'unit' ? o.quantity : 1
const f = reactive({
  sales: o?.sales || '',
  kind: o?.kind || '租赁',
  quantity: o?.quantity || 1,
  start: o?.start || today(),
  months: o?.months || 24,
  cycle: o?.cycle || '月付',
  pricing: o?.pricing || 'total',
  rent: o?.cycle ? o.price / divisor / 100 : 380,
  deposit: o?.cycle ? o.deposit / divisor / 100 : 3000,
  buy: o && !o.cycle ? o.price / divisor / 100 : '',
})
const rent = computed(() => f.kind === '租赁'),
  unit = computed(() => f.pricing === 'unit')
function build() {
  const factor = unit.value ? f.quantity : 1
  return {
    sales: f.sales,
    clubId: props.club.id,
    quantity: f.quantity,
    pricing: f.pricing,
    kind: f.kind,
    start: f.start,
    months: rent.value ? f.months : 0,
    cycle: rent.value ? f.cycle : '',
    price: cents(rent.value ? f.rent : f.buy) * factor,
    deposit: rent.value ? cents(f.deposit, '押金') * factor : 0,
  }
}
const preview = computed(() => {
  try {
    const row = build()
    if (!row.start || !row.price || !row.quantity || (!row.months && rent.value)) return
    checkOrder({ ...row, sales: '预览' }, o)
    return { ...row, ...balance({ ...row, payments: [] }) }
  } catch {
    return null
  }
})
async function submit() {
  const result = await commit(o ? 'ordersUpdate' : 'ordersCreate', build(), o)
  emit('saved', result.id)
}
</script>
<template>
  <FormModal
    :title="o ? '编辑订单 · ' + o.id : '新建设备订单'"
    :width="760"
    :submit="submit"
    ok="保存订单"
    @close="$emit('close')"
  >
    <el-form-item label="球房"><el-input :model-value="club.name" disabled /></el-form-item>
    <div class="three">
      <el-form-item label="销售人员" required>
        <el-input
          v-model.trim="f.sales"
          autocomplete="off"
          maxlength="30"
          placeholder="请输入销售人员姓名"
        />
      </el-form-item>
      <el-form-item label="购买方式" required>
        <el-select v-model="f.kind" :disabled="locked">
          <el-option value="租赁" />
          <el-option value="买断" />
        </el-select>
      </el-form-item>
      <el-form-item label="设备数量（台）" required>
        <el-input-number v-model="f.quantity" :disabled="locked" :min="1" :max="999" :precision="0" />
      </el-form-item>
    </div>
    <div class="inline pale pricing">
      <span>计价方式</span>
      <el-radio-group v-model="f.pricing" :disabled="locked">
        <el-radio value="total">按总价填写</el-radio>
        <el-radio value="unit">按单台填写计算</el-radio>
      </el-radio-group>
    </div>
    <div class="three">
      <el-form-item :label="rent ? '起租日（销售日期）' : '销售日期'" required>
        <el-date-picker v-model="f.start" type="date" value-format="YYYY-MM-DD" :disabled="locked" />
      </el-form-item>
      <template v-if="rent">
        <el-form-item :label="o?.months === 12 ? '租期（月）' : '租期（月，2 年起租）'" required>
          <el-input-number
            v-model="f.months"
            :min="o?.months === 12 ? 12 : 24"
            :max="1200"
            :precision="0"
            :disabled="locked"
          />
        </el-form-item>
        <el-form-item label="付款周期" required>
          <el-select v-model="f.cycle" :disabled="locked">
            <el-option v-for="(_, cycle) in cycles" :value="cycle" :key="cycle" />
          </el-select>
        </el-form-item>
        <el-form-item :label="unit ? '单台押金（元）' : '押金总额（元）'" required>
          <el-input v-model.trim="f.deposit" :disabled="locked" />
        </el-form-item>
        <el-form-item :label="unit ? '单台月租金（元）' : '月租金总额（元）'" required>
          <el-input v-model.trim="f.rent" :disabled="locked" />
        </el-form-item>
      </template>
      <el-form-item v-else :label="unit ? '单台买断价（元）' : '买断总价（元）'" required>
        <el-input v-model.trim="f.buy" :disabled="locked" />
      </el-form-item>
    </div>
    <div class="note" v-if="preview">
      <div v-if="rent" class="row">
        <span>租至 {{ preview.end }}</span>
        <span>押金 {{ money(preview.deposit) }} · 月租 {{ money(preview.price) }}</span>
      </div>
      <div class="row">
        <span>{{ rent ? '首期' : '付款日' }} {{ f.start }}　{{ money(preview.bills[0].gross) }}</span>
        <strong>整单应收{{ rent ? '（含押金）' : '' }}　{{ money(preview.total) }}</strong>
      </div>
    </div>
    <p v-if="locked" class="sub">该订单已有收款记录，仅可修改销售人员。</p>
  </FormModal>
</template>
<style scoped>
.pricing {
  padding: 6px 12px;
  margin-bottom: 14px;
}
.note .row + .row {
  margin-top: 6px;
}
</style>
