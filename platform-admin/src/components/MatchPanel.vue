<script setup>
import dayjs from 'dayjs'
import { computed, ref } from 'vue'
import { db, find, person, clubName } from '../store'
const props = defineProps({ id: String, shot: Number, frame: Number, videoId: String })
const game = computed(() => find('matches', props.id))
const clips = computed(() => db.videos.filter((v) => v.matchId === props.id))
const chosen = ref(
  props.videoId ||
    clips.value.find((v) => v.shot === props.shot && v.frame === props.frame)?.id ||
    clips.value.find((v) => v.url)?.id ||
    clips.value[0]?.id,
)
const video = computed(() => clips.value.find((v) => v.id === chosen.value))
const shots = computed(() =>
  clips.value.filter((v) => v.shot).sort((a, b) => a.frame - b.frame || a.shot - b.shot),
)
const position = computed(() => shots.value.findIndex((v) => v.id === chosen.value))
const expiry = computed(() => {
  const v = video.value,
    days = db.retention[0]?.[{ 全场录像: 'full', 单杆视频: 'shot', 精彩集锦: 'clip' }[v?.type]]
  return v && days && v.status !== '已清理'
    ? '预计清理 ' + dayjs(v.time).add(days, 'day').format('YYYY-MM-DD')
    : ''
})
const label = (v) => (v.shot ? '第 ' + v.frame + ' 局 · 第 ' + v.shot + ' 杆' : v.type)
</script>
<template>
  <div class="stack">
    <div class="pale" v-if="game">
      <div class="row">
        <b>{{ person(game.a) }}　{{ game.scoreA }} : {{ game.scoreB }}　{{ person(game.b) }}</b>
        <BadgeState :value="game.status" />
      </div>
      <small class="sub">
        {{ game.id }} · {{ clubName(game.clubId) }} · {{ game.deviceId }} · {{ game.mode }}模式
      </small>
    </div>
    <h3>逐杆记录</h3>
    <small class="muted">仅展示有更正记录或单杆视频的杆次。</small>
    <div v-for="r in db.corrections.filter((c) => c.matchId === id)" :key="r.id" class="note">
      {{ r.event }}　原判 {{ r.original }}　申请 {{ r.requested }}　{{ r.status }} {{ r.decision }}
      {{ r.final }}
      <p>{{ r.note }}</p>
    </div>
    <div v-if="clips.length">
      <div class="row line" v-for="v in shots" :key="v.id">
        <b>{{ label(v) }}</b>
        <BadgeState :value="v.status" />
        <el-button link type="primary" @click="chosen = v.id">
          {{ v.url ? '播放' : v.error ? '失败原因' : '详情' }}
        </el-button>
      </div>
      <h3>全场录像与集锦</h3>
      <div class="inline">
        <small v-if="shots.length === clips.length">暂无全场录像或集锦</small>
        <el-button
          v-for="v in clips.filter((x) => !x.shot)"
          :key="v.id"
          size="small"
          :type="v.id === chosen ? 'primary' : 'default'"
          @click="chosen = v.id"
        >
          {{ label(v) }}
        </el-button>
      </div>
      <template v-if="video">
        <div class="row line">
          <b>{{ label(video) }}</b>
          <div class="inline" v-if="position >= 0">
            <el-button
              link
              type="primary"
              :disabled="position === 0"
              @click="chosen = shots[position - 1].id"
            >
              上一杆
            </el-button>
            <el-button
              link
              type="primary"
              :disabled="position === shots.length - 1"
              @click="chosen = shots[position + 1].id"
            >
              下一杆
            </el-button>
          </div>
        </div>
        <video
          v-if="video.url && video.status === '可播放'"
          :key="video.id"
          controls
          preload="metadata"
          :src="video.url"
        />
        <p class="sub">
          {{ video.id }}　{{ video.time }} · {{ video.status }}　{{ video.error }}　{{ expiry }}
        </p>
      </template>
    </div>
    <small v-else>该场次暂无关联录像</small>
  </div>
</template>
