<script setup>
import { ref, reactive, computed } from 'vue'
import { clubAreas } from '../domain/areas'
import { db, commit, confirm, perform, find } from '../store'
import { cents, mask } from '../domain/billing'
import { requireThat, check } from '../api/check'
import { ops } from '../api/contract'
const props = defineProps({ club: Object, admins: Boolean })
defineEmits(['close', 'success'])
const original = props.club
const data = reactive(
  Object.fromEntries(Object.keys(ops.clubsUpdate.body.properties).map((k) => [k, original?.[k] ?? ''])),
)
data.rate = original?.rate == null ? '' : String(original.rate / 100)
const selected = ref(-1),
  person = ref(null),
  draft = ref([])
const managers = computed(() =>
  original ? db.users.filter((u) => u.clubId === original.id) : draft.value,
)
const areaKeys = ['province', 'city', 'district']
const options = computed(() => [
  Object.keys(clubAreas),
  Object.keys(clubAreas[data.province] || {}),
  Object.values(clubAreas[data.province]?.[data.city] || {}),
])
let managerTarget = null
function add(i = -1) {
  if (original) managerTarget = find('clubs', original.id)
  selected.value = i
  person.value = { ...(draft.value[i] || { name: '', phone: '' }) }
}
async function savePerson() {
  const m = person.value
  check(ops.manager.body, m)
  const u = db.users.find((u) => u.phone === m.phone)
  requireThat(
    !u || (u.name === m.name && !u.clubId && u.status === '正常'),
    '该号码已有授权、受限或姓名不符',
  )
  requireThat(
    m.phone !== data.phone && !db.clubs.some((c) => c.phone === m.phone),
    '负责人已有权限，请使用其他手机号',
  )
  if (original) return commit('manager', m, managerTarget)
  requireThat(
    !draft.value.some((p, i) => i !== selected.value && p.phone === m.phone),
    '管理员手机号重复',
  )
  if (selected.value < 0) draft.value.push(m)
  else draft.value[selected.value] = m
}
async function remove(m, i) {
  if (!original) return draft.value.splice(i, 1)
  if (await confirm('移除 ' + m.name + ' 的管理权限？保留用户账号。'))
    await perform('revoke', { clubId: original.id }, m)
}
function save() {
  const payload = { ...data, rate: data.rate === '' ? null : cents(data.rate, '分润比例') }
  if (!original) {
    requireThat(draft.value.length, '请至少添加并保存一名球房管理员')
    payload.managers = draft.value
  }
  return commit(original ? 'clubsUpdate' : 'clubsCreate', payload, original)
}
</script>
<template>
  <FormModal
    :title="admins ? '球房管理员 · ' + original.name : original ? '编辑资料' : '新建球房'"
    :width="760"
    :submit="admins ? undefined : save"
    ok="保存球房"
    @success="$emit('success', $event)"
    @close="$emit('close')"
  >
    <template v-if="!admins">
      <div class="three">
        <el-form-item label="球房名称" required>
          <el-input v-model.trim="data.name" maxlength="60" />
        </el-form-item>
        <el-form-item label="联系人" required>
          <el-input v-model.trim="data.contact" maxlength="30" />
        </el-form-item>
        <el-form-item label="联系电话" required>
          <el-input v-model.trim="data.phone" maxlength="11" />
        </el-form-item>
      </div>
      <div class="three">
        <el-form-item
          v-for="(key, i) in areaKeys"
          :key="key"
          :label="['省份', '城市', '区县'][i]"
          required
        >
          <el-select
            v-model="data[key]"
            filterable
            :disabled="!options[i].length"
            @change="areaKeys.slice(i + 1).forEach((k) => (data[k] = ''))"
          >
            <el-option v-for="s in options[i]" :key="s" :value="s" />
          </el-select>
        </el-form-item>
      </div>
      <div class="two">
        <el-form-item label="详细地址（选填）"><el-input v-model.trim="data.address" /></el-form-item>
        <el-form-item label="默认销售分润比例（%）">
          <el-input v-model.trim="data.rate" placeholder="未设置">
            <template #append>%</template>
          </el-input>
        </el-form-item>
      </div>
    </template>
    <template v-if="admins || !original">
      <div class="row line">
        <b>
          球房管理员
          <span class="danger" v-if="!original">（必填）</span>
        </b>
        <el-button link type="primary" @click="add()">添加管理员</el-button>
      </div>
      <p v-if="!managers.length" class="muted line">
        {{ admins ? '暂无管理员' : '请先保存管理员，新建球房后授权生效。' }}
      </p>
      <div class="line row" v-for="(m, i) in managers" :key="m.phone">
        <span>{{ m.name }}　{{ mask(m.phone) }}　{{ m.id }}</span>
        <div class="inline">
          <el-button v-if="!original" link type="primary" @click="add(i)">编辑</el-button>
          <el-button link type="danger" @click="remove(m, i)">移除</el-button>
        </div>
      </div>
    </template>
  </FormModal>
  <FormModal
    v-if="person"
    :title="selected < 0 ? '添加管理员' : '编辑管理员'"
    ok="保存管理员"
    :submit="savePerson"
    @close="person = null"
  >
    <el-form-item label="管理员姓名" required>
      <el-input v-model.trim="person.name" maxlength="30" />
    </el-form-item>
    <el-form-item label="手机号码" required>
      <el-input v-model.trim="person.phone" maxlength="11" />
    </el-form-item>
    <p class="muted">已注册的手机号会关联原账号，请核对姓名。</p>
  </FormModal>
</template>
