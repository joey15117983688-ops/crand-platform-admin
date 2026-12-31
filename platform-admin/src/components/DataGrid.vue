<script setup>
import { computed, ref, watch, reactive, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { toCsv } from '../domain/csv'
const media = window.matchMedia('(max-width: 700px)')
const small = ref(media.matches)
function resize() {
  small.value = media.matches
}
media.addEventListener('change', resize)
onUnmounted(() => media.removeEventListener('change', resize))
const props = defineProps({
  rows: { type: Array, required: true },
  cols: { type: Array, required: true },
  placeholder: { default: '搜索列表' },
  filters: { type: Array, default: () => [] },
  actions: { default: 150 },
  query: Function,
  include: Function,
  exportCols: Array,
  empty: { default: '暂无记录' },
  simple: Boolean,
})
const emit = defineEmits(['reset'])
const route = useRoute(),
  q = ref(props.simple ? '' : route.query.q || ''),
  params = reactive(props.simple ? {} : { ...route.query }),
  page = ref(1),
  size = ref(10)
const value = (r, col) => (col[3] ? col[3](r) : r[col[0]])
const searched = computed(() =>
  props.rows.filter((r) => {
    const s = q.value.trim().toLowerCase()
    return (
      (!s ||
        String(props.query ? props.query(r) : [r.id, ...props.cols.map((c) => value(r, c))].join(' '))
          .toLowerCase()
          .includes(s)) &&
      props.filters.every(([k, , , get]) => !params[k] || (get ? get(r, params[k]) : r[k] === params[k]))
    )
  }),
)
const result = computed(() => (props.include ? searched.value.filter(props.include) : searched.value))
watch([q, params, size], () => (page.value = 1), { deep: true })
watch(
  () => result.value.length,
  (n) => (page.value = Math.max(1, Math.min(page.value, Math.ceil(n / size.value)))),
)
const current = computed(() =>
  result.value.slice((page.value - 1) * size.value, page.value * size.value),
)
function reset() {
  q.value = ''
  for (const k in params) delete params[k]
  page.value = 1
  emit('reset')
}
function download(name = route.meta.label) {
  const cols = props.exportCols || props.cols
  toCsv(name, [cols.map((c) => c[1]), ...result.value.map((r) => cols.map((c) => value(r, c)))])
}
defineExpose({ download, reset, first: () => (page.value = 1) })
</script>
<template>
  <section class="card gridbox">
    <div v-if="!simple" class="tools inline">
      <el-input
        v-model="q"
        clearable
        :prefix-icon="Search"
        :placeholder="placeholder"
        :aria-label="placeholder"
        class="search"
      />
      <el-select
        v-for="[key, name, options] in filters"
        :key="key"
        v-model="params[key]"
        clearable
        filterable
        :aria-label="name"
        :placeholder="name"
      >
        <el-option
          v-for="opt of options"
          :key="opt.value ?? opt"
          :value="opt.value ?? opt"
          :label="opt.label ?? opt"
        />
      </el-select>
      <slot name="filters" />
      <el-button @click="reset">重置</el-button>
    </div>
    <slot name="extra" :rows="searched" />
    <template v-if="small">
      <article v-for="row in current" :key="row.id" class="compact">
        <div v-for="c in cols" :key="c[0]" :class="{ stretch: c[2] >= 200 }">
          <small>{{ c[1] }}</small>
          <slot :name="c[0]" :row="row" :value="value(row, c)">
            <BadgeState v-if="c[0] === 'status'" :value="value(row, c)" />
            <span v-else>{{ value(row, c) ?? '—' }}</span>
          </slot>
        </div>
        <div v-if="$slots.actions" class="actions stretch"><slot name="actions" :row="row" /></div>
      </article>
      <el-empty v-if="!current.length" :image-size="56" :description="empty" />
    </template>
    <el-table v-else :data="current" row-key="id" style="width: 100%" :empty-text="empty">
      <el-table-column
        v-for="c in cols"
        :key="c[0]"
        :label="c[1]"
        :min-width="c[2] || 120"
        :align="c[4] || 'left'"
      >
        <template #default="{ row }">
          <slot v-if="row?.id != null" :name="c[0]" :row="row" :value="value(row, c)">
            <BadgeState v-if="c[0] === 'status'" :value="value(row, c)" />
            <span v-else>{{ value(row, c) ?? '—' }}</span>
          </slot>
        </template>
      </el-table-column>
      <el-table-column v-if="$slots.actions" label="操作" :width="actions" fixed="right">
        <template #default="{ row }">
          <div v-if="row?.id != null" class="actions"><slot name="actions" :row="row" /></div>
        </template>
      </el-table-column>
    </el-table>
    <footer v-if="!simple || result.length > size" class="row">
      <small>共 {{ result.length }} 条记录</small>
      <el-pagination
        v-model:current-page="page"
        :total="result.length"
        :page-size="size"
        :pager-count="5"
        layout="prev, pager, next"
        background
        size="small"
      />
    </footer>
  </section>
</template>
<style scoped>
.compact {
  padding: 16px;
  border-block-start: 1px solid var(--line);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  line-height: 1.5;
  overflow-wrap: anywhere;
  font-size: 13px;
}
.compact > div > small:first-child {
  display: block;
  color: var(--muted);
  margin-bottom: 5px;
  font-size: 12px;
}
.stretch {
  grid-column: 1/-1;
}
.compact .actions {
  justify-content: flex-end;
  gap: 14px;
  border-block-start: 1px dashed var(--line);
  padding-top: 10px;
  min-height: 38px;
}
</style>
