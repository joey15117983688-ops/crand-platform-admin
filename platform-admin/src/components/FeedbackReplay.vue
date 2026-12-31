<script setup>
import { computed, ref, watch } from 'vue'
import { clubName } from '../store'
const props = defineProps({ row: Object, compact: Boolean })
const clips = computed(() => props.row.shotClips || [])
const index = ref(-1),
  full = ref(false)
watch(
  () => props.row.id,
  () => {
    index.value = clips.value.findIndex((c) => c.frame === props.row.frame && c.shot === props.row.shot)
    full.value = index.value < 0 && !!props.row.matchUrl
  },
  { immediate: true },
)
const url = computed(() => (full.value ? props.row.matchUrl : clips.value[index.value]?.url))
const failed = ref(false)
watch(url, () => (failed.value = false))
function shots() {
  full.value = false
  if (index.value < 0) index.value = 0
}
</script>
<template>
  <div :class="{ compact }" class="evidence">
    <section>
      <div class="row">
        <el-radio-group :model-value="full" size="small" @change="(v) => (v ? (full = true) : shots())">
          <el-radio-button :value="true" :disabled="!row.matchUrl">对局视频</el-radio-button>
          <el-radio-button :value="false" :disabled="!clips.length">
            单杆视频 · {{ clips.length }}
          </el-radio-button>
        </el-radio-group>
      </div>
      <video
        v-if="url && !failed"
        :key="url"
        :src="url"
        controls
        preload="metadata"
        @error="failed = true"
      />
      <p class="sub" v-else>{{ failed ? '视频加载失败，请核对播放地址' : '该反馈暂无对应录像' }}</p>
      <div v-if="!full && clips.length" class="picker">
        <el-button link type="primary" :disabled="index <= 0" @click="index--">上一杆</el-button>
        <el-select size="small" v-model="index" aria-label="选择单杆视频" style="width: 158px">
          <el-option
            v-for="(c, i) in clips"
            :key="c.frame + '-' + c.shot"
            :value="i"
            :label="
              '第' +
              c.frame +
              '局 · 第' +
              c.shot +
              '杆' +
              (c.frame === row.frame && c.shot === row.shot ? '（反馈）' : '')
            "
          />
        </el-select>
        <el-button link type="primary" :disabled="index >= clips.length - 1" @click="index++">
          下一杆
        </el-button>
      </div>
    </section>
    <div class="meta">
      <div class="inline" v-if="compact">
        <b>{{ row.user }} · {{ row.type }}</b>
        <BadgeState :value="row.status" />
        <small>{{ row.time }}</small>
      </div>
      <p>
        {{ row.clubId ? clubName(row.clubId) : '' }}　{{ row.matchId }} · 第 {{ row.frame }} 局 · 第
        {{ row.shot }} 杆
      </p>
      <p v-if="row.duel || row.score">
        <b>{{ row.duel }}</b>
        　{{ row.score }}
      </p>
      <p v-if="row.shotInfo">原始判定　{{ row.shotInfo }}</p>
      <p v-if="row.evidence">{{ row.evidence }}</p>
    </div>
  </div>
</template>
<style scoped>
.compact {
  display: flex;
  align-items: center;
  gap: 24px;
  flex: 1;
}
.compact section {
  width: 294px;
  max-width: 100%;
}
video {
  display: block;
  margin: 8px auto;
  aspect-ratio: 16/9;
  object-fit: contain;
}
.picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.meta {
  overflow-wrap: anywhere;
}
.meta p {
  margin: 10px 0 0;
}
@media (max-width: 920px) {
  .compact {
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
  }
}
</style>
