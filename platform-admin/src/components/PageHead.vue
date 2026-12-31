<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { routeMenu } from '../navigation'
const route = useRoute(),
  router = useRouter()
const parents = { '10-1': '15-0', '10-2': '15-1' }
const parent = computed(() => parents[route.name])
const tabs = computed(() =>
  Object.fromEntries(Object.entries(routeMenu(route.name)[3]).filter(([key]) => !parents[key])),
)
</script>
<template>
  <div class="row pagehead">
    <h1>{{ route.meta.title }}</h1>
    <div class="inline"><slot /></div>
  </div>
  <el-tabs
    v-if="Object.keys(tabs).length > 1"
    class="navtabs"
    :model-value="parent || route.name"
    @tab-change="(n) => router.push('/' + n)"
  >
    <el-tab-pane v-for="(name, key) in tabs" :key="key" :label="name" :name="key" />
  </el-tabs>
  <div class="row" style="margin: 0 0 14px" v-if="parent">
    <h2>{{ route.meta.label }}</h2>
    <router-link :to="'/' + parent">返回{{ tabs[parent] }}</router-link>
  </div>
</template>
