import type { RouteRecordRaw } from 'vue-router'
import { Layout } from '@/router/layout'

type StaticRoute = RouteRecordRaw & {
  hidden?: boolean
  alwaysShow?: boolean
}

/**
 * 删减版静态菜单，路径和页面与 clklog-v2 的 asyncRoutes 对齐。
 * 页面组件取自完整版 Vue 3 里对应功能的升级实现。
 */
const asyncRoutes: StaticRoute[] = [
  {
    path: '/visitorAnalysis',
    component: Layout,
    name: 'visitorAnalysis',
    meta: { title: '访客分析', icon: 'visitor' },
    children: [
      {
        path: 'newoldVisitor',
        component: () => import('@/views/visitor-analysis/newOld-visitor-analysis.vue'),
        name: 'newoldVisitor',
        meta: { title: '新老访客' },
      },
      {
        path: 'regional',
        component: () => import('@/views/visitor-analysis/regional-analysis.vue'),
        name: 'regional',
        meta: { title: '地域分析' },
      },
      {
        path: 'sourceWeb',
        component: () => import('@/views/visitor-analysis/sourceWeb-analysis.vue'),
        name: 'sourceWebAnalysis',
        meta: { title: '来源网站' },
      },
      {
        path: 'channel',
        component: () => import('@/views/visitor-analysis/channel-analysis/index.vue'),
        name: 'channel',
        meta: { title: '渠道分析' },
      },
      {
        path: 'equipment',
        component: () => import('@/views/visitor-analysis/equipment-analysis/index.vue'),
        name: 'equipment',
        meta: { title: '设备分析' },
      },
    ],
  },
  {
    path: '/access',
    component: Layout,
    redirect: '/access/visitedPage',
    name: 'access',
    alwaysShow: true,
    meta: { title: '访问分析', icon: 'access' },
    children: [
      {
        path: 'visitedPage',
        component: () => import('@/views/access-analysis/InterviewedPage/visitedpage.vue'),
        name: 'visitedPage',
        meta: { title: '受访页面' },
      },
      {
        path: 'search',
        component: () => import('@/views/access-analysis/searchTerm/siteoutSearch.vue'),
        name: 'search',
        meta: { title: '站外搜索' },
      },
    ],
  },
  {
    path: '/userBehavior',
    component: Layout,
    redirect: '/userBehavior/portrait',
    name: 'userBehavior',
    alwaysShow: true,
    meta: { title: '用户分析', icon: 'userBehavior' },
    children: [
      {
        path: 'portrait',
        component: () => import('@/views/user-behavior/behaviorAnalysis/index.vue'),
        name: 'portrait',
        meta: { title: '用户画像' },
      },
      {
        path: 'userLoyalty',
        component: () => import('@/views/user-behavior/loyaltyAnalysis/index.vue'),
        name: 'userLoyalty',
        meta: { title: '忠诚度分析' },
      },
    ],
  },
  {
    path: '/botAnalysis',
    component: Layout,
    redirect: '/botAnalysis/index',
    children: [
      {
        path: 'index',
        component: () => import('@/views/visitor-analysis/bot-analysis.vue'),
        name: 'botAnalysis',
        meta: { title: '机器人分析', icon: 'trend', affix: true },
      },
    ],
  },
  {
    path: '/crashAnalysis',
    component: Layout,
    redirect: '/crashAnalysis/crash',
    name: 'crashLayout',
    children: [
      {
        path: 'crash',
        component: () => import('@/views/collapse-analysis/index.vue'),
        name: 'crash',
        meta: { title: 'App崩溃分析', icon: 'trend', affix: true },
      },
    ],
  },
  {
    path: '/sysManage',
    component: Layout,
    redirect: '/sysManage/appManage',
    name: 'sysManage',
    alwaysShow: true,
    meta: { title: '系统设置', icon: 'setting' },
    children: [
      {
        path: 'appManage',
        component: () => import('@/views/sys-manage/app-manage.vue'),
        name: 'appManage',
        meta: { title: '项目管理' },
      },
      {
        path: 'globalSetting',
        component: () => import('@/views/sys-manage/global-setting.vue'),
        name: 'globalSetting',
        meta: { title: '全局设置' },
      },
      {
        path: 'user',
        component: () => import('@/views/auth-manage/User.vue'),
        name: 'user',
        meta: { title: '账号管理' },
      },
    ],
  },
  {
    path: '/apiKey',
    component: Layout,
    redirect: '/apiKey/manage',
    name: 'apiKeyLayout',
    children: [
      {
        path: 'manage',
        component: () => import('@/views/sys-manage/api-key.vue'),
        name: 'manage',
        meta: { title: '密钥管理', icon: 'setting', affix: true },
      },
    ],
  },
  {
    path: '/pro',
    component: Layout,
    name: 'proLayout',
    children: [
      {
        path: 'https://pro.clklog.com',
        redirect: 'https://pro.clklog.com',
        name: 'clklog',
        meta: { title: '商业版功能', icon: 'morefunc', affix: true },
      },
    ],
  },
]

export default asyncRoutes
