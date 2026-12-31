import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import 'element-plus/theme-chalk/el-message.css'
import 'element-plus/theme-chalk/el-message-box.css'
import 'element-plus/theme-chalk/el-loading.css'
import { menus } from './navigation.js'
import App from './App.vue'
import './styles.css'
const pages = import.meta.glob('./views/*.vue')
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    ...menus.flatMap(([group, title, , tabs]) =>
      Object.entries(tabs).map(([key, label]) => {
        const name =
          {
            '0-0': 'Dashboard',
            '1-0': 'Clubs',
            '1-2': 'Users',
            '2-0': 'Devices',
            '3-0': 'Rules',
            '5-0': 'Videos',
            '15-0': 'Inspection',
          }[key] || 'Records'
        return {
          name: key,
          path: '/' + key,
          component: pages['./views/' + name + '.vue'],
          meta: { group: key === '1-2' ? 'users' : group, title, label },
        }
      }),
    ),
    {
      path: '/1-0/:id',
      name: 'club',
      meta: { group: 'clubs', title: '球房与用户', label: '球房详情' },
      component: pages['./views/ClubDetail.vue'],
    },
    ...Object.entries({
      '1-0': '134',
      '2-0': '12345',
      '3-0': '123',
      '4-0': '1235',
      '5-0': '1234567',
      '6-0': '24',
      '7-2': '01345',
      '11-0': '12',
      '8-0': '23',
      '8-1': '4',
    }).flatMap(([target, keys]) =>
      [...keys].map((k) => ({ path: '/' + target.split('-')[0] + '-' + k, redirect: '/' + target })),
    ),
    { path: '/10-4', redirect: '/15-0' },
    { path: '/:pathMatch(.*)*', redirect: '/0-0' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
router.afterEach((to) => {
  document.title = to.meta.label + ' · 创宏 S8 平台管理后台'
})
createApp(App).use(router).mount('#app')
