<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bell, ArrowDown, User, Expand, Refresh } from '@element-plus/icons-vue'
import zhCN from 'element-plus/es/locale/lang/zh-cn'
import { menus, routeMenu } from './navigation'
import { session, login, clear, confirm, refresh, loading, busy, db, problem } from './store'
import { demo, request } from './api/client'
import 'element-plus/theme-chalk/el-notification.css'
import { ElNotification, ElMessage } from 'element-plus'
const route = useRoute(),
  router = useRouter(),
  drawer = ref(false),
  panel = ref(''),
  checking = ref(true)
const menu = computed(() => routeMenu(route.name === 'club' ? '1-0' : route.name))
const pending = computed(() => db.feedback.filter((r) => r.status === '待处理').length)
let known, notice
watch(
  () => db.feedback,
  (items) => {
    if (!session.value) {
      known = undefined
      notice?.close()
      return
    }
    const fresh = items.filter((r) => r.status === '待处理' && known && !known.has(r.id))
    known = new Set(items.map((r) => r.id))
    if (!fresh.length || ['0-0', '14-0'].includes(route.name)) return
    notice?.close()
    notice = ElNotification({
      title: '纠错与复核 · 收到 ' + fresh.length + ' 条反馈',
      message: fresh[0].user + ' · ' + fresh[0].type + '，点击查看',
      type: 'warning',
      duration: 8000,
      onClick() {
        if (document.querySelector('[role="dialog"]')) return ElMessage.info('请先完成或关闭当前操作')
        notice.close()
        router.push('/14-0?q=' + encodeURIComponent(fresh[0].id))
      },
    })
  },
)
const count = computed(() => db.activations.filter((r) => !r.read).length)
const active = computed(() => '/' + Object.keys(menu.value[3])[0])
watch(
  [() => route.path, session],
  () => {
    drawer.value = false
    panel.value = ''
    if (session.value && route.meta.group) refresh(route.meta.group)
  },
  { immediate: true },
)
async function start() {
  checking.value = true
  try {
    await login()
  } finally {
    checking.value = false
  }
}
if (!demo || !sessionStorage.getItem('crand-signed-out')) start()
else checking.value = false
function enter() {
  if (demo || !import.meta.env.VITE_LOGIN_URL) start()
  else location.assign(import.meta.env.VITE_LOGIN_URL)
}
async function showActivations() {
  await refresh(undefined, false, ['clubs', 'devices'])
  if (session.value && !problem.value) panel.value = 'bell'
}
async function command(k) {
  if (k === 'logout') {
    if (!(await confirm('退出当前管理员账号？', '退出登录'))) return
    try {
      await request('logout', { body: {} })
      clear()
    } catch (e) {
      ElMessage.error(e.message)
    }
  } else if (demo && k === 'reset') {
    if (await confirm('仅清空本项目的本地演示数据，恢复初始样例。', '重置演示数据')) {
      ;(await import('./mock/index.js')).reset()
      indexedDB.deleteDatabase('crand-platform-files')
      location.reload()
    }
  } else panel.value = k
}
</script>
<template>
  <el-config-provider :locale="zhCN">
    <div v-if="!session" class="login">
      <section class="card">
        <h2>创宏 S8 平台管理后台</h2>
        <p v-if="problem" class="danger">{{ problem }}</p>
        <el-button type="primary" :loading="checking" @click="enter">
          {{ demo ? '以管理员身份登录' : '登录平台' }}
        </el-button>
      </section>
    </div>
    <div v-else class="shell">
      <div v-if="drawer" class="shade" @click="drawer = false"></div>
      <aside :class="{ opened: drawer }">
        <router-link class="brand" to="/0-0">
          <img src="./assets/crand-transparent.png" alt="CRAND Technologies" />
        </router-link>
        <el-menu
          :default-active="active"
          background-color="transparent"
          text-color="#c7d4e6"
          active-text-color="#fff"
          @select="
            (url) => {
              drawer = false
              router.push(url)
            }
          "
        >
          <el-menu-item
            v-for="[group, title, icon, tabs] of menus"
            :key="group"
            :index="'/' + Object.keys(tabs)[0]"
          >
            <el-icon><component :is="icon" /></el-icon>
            {{ title }}
            <b class="count" v-if="group === 'feedback' && pending">{{ pending }}</b>
          </el-menu-item>
        </el-menu>
        <div class="caption">平台管理后台　·　V1.0</div>
      </aside>
      <section class="workspace">
        <header class="row topbar">
          <div class="inline">
            <el-button class="hamburger" :icon="Expand" text aria-label="菜单" @click="drawer = true" />
            <span class="crumb">平台管理后台　 /　</span>
            <b>{{ menu[1] }}</b>
          </div>
          <div class="inline">
            <el-tag v-if="demo" class="demo" type="info" effect="plain">演示环境</el-tag>
            <el-button
              :icon="Refresh"
              aria-label="刷新列表"
              title="刷新列表"
              circle
              text
              :loading="loading"
              @click="refresh()"
            />
            <el-badge :value="count" :hidden="!count">
              <el-button
                :icon="Bell"
                text
                @click="showActivations"
                :disabled="loading"
                aria-label="激活提醒"
              >
                <span class="crumb">激活提醒</span>
              </el-button>
            </el-badge>
            <el-dropdown trigger="click" @command="command">
              <el-button :icon="User">
                管理员
                <el-icon><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="account">账号信息</el-dropdown-item>
                  <el-dropdown-item v-if="demo" command="reset">重置演示数据</el-dropdown-item>
                  <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </header>
        <main v-loading="loading" :aria-busy="busy || loading">
          <el-alert v-if="problem" type="error" :closable="false" :title="problem" show-icon>
            <el-button link @click="refresh()">重新加载</el-button>
          </el-alert>
          <router-view v-slot="{ Component }">
            <component :is="Component" :key="route.fullPath" />
          </router-view>
        </main>
      </section>
      <el-dialog :model-value="panel === 'account'" title="账号信息" width="420" @close="panel = ''">
        <p>{{ session.name }}　{{ session.role }}</p>
        <p>账号　{{ session.id }}</p>
        <p>{{ demo ? '本机演示数据保存在当前浏览器，可通过管理员菜单重置。' : '已连接平台服务' }}</p>
      </el-dialog>
      <ActivationList v-if="panel === 'bell'" @close="panel = ''" />
    </div>
  </el-config-provider>
</template>
