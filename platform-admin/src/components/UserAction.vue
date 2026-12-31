<script setup>
import { ref } from 'vue'
import { commit, listOptions, clubName } from '../store'
import { ops } from '../api/contract'
const props = defineProps({ user: Object, action: String })
defineEmits(['close'])
const u = props.user,
  key = props.action,
  club = ref(''),
  note = ref('')
const title = ops[key].title
const desc = {
  restrict: '限制后暂停球房管理员权限、授权与新约球，保留已有订单和对局。',
  restore: '恢复后，仍保留的管理员授权重新生效。',
  memo: '备注仅平台管理员可见。',
  grant: '该用户可在小程序查看设备、激活设备和缴费。',
  revoke: '移除当前球房管理授权，保留账号。',
}
function save() {
  return commit(
    key,
    key === 'grant'
      ? { clubId: club.value }
      : key === 'revoke'
        ? { clubId: u.clubId }
        : { note: note.value },
    u,
  )
}
</script>
<template>
  <FormModal
    :title="title"
    :ok="
      key === 'memo'
        ? '保存备注'
        : '确认' + { grant: '授权', revoke: '移除', restrict: '限制', restore: '恢复' }[key]
    "
    :submit="save"
    @close="$emit('close')"
  >
    <div class="stack">
      <h3>{{ u.name }} · {{ u.id }}　{{ u.clubId ? clubName(u.clubId) : '' }}</h3>
      <p class="note">{{ desc[key] }}</p>
      <el-form-item label="管理球房" required v-if="key === 'grant'">
        <el-select v-model="club" filterable>
          <el-option v-for="o in listOptions('clubs')" :key="o.value" v-bind="o" />
        </el-select>
      </el-form-item>
      <el-form-item
        v-else-if="key !== 'revoke'"
        :label="key === 'memo' ? '内部备注' : '操作原因'"
        required
      >
        <el-input v-model.trim="note" type="textarea" maxlength="300" show-word-limit :rows="4" />
      </el-form-item>
    </div>
  </FormModal>
</template>
