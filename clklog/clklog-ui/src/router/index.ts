import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { hideSidebarPathNames } from '@/utils/index'
import { shouldHideSidebarByMeta } from '@/utils/route-meta'
import { useAppStore } from '@/stores/app'
import type { AppRouteRecordRaw } from '@/stores/permission'
import { Layout } from '@/router/layout'

export const constantRoutes: AppRouteRecordRaw[] = [
  {
    path: '/redirect',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '/redirect/:path(.*)',
        component: () => import('@/views/redirect/index.vue'),
      },
    ],
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/login/index.vue'),
    hidden: true,
  },
  {
    path: '/auth-redirect',
    component: () => import('@/views/login/auth-redirect.vue'),
    hidden: true,
  },
  {
    path: '/NoPermission',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        name: 'NoPermission',
        hidden: true,
        component: () => import('@/views/error-page/NoPermission.vue'),
        meta: { hideSidebar: true, title: '无权限' },
      },
    ],
  },
  {
    path: '/',
    component: Layout,
    redirect: '/index',
    children: [
      {
        path: 'index',
        component: () => import('@/views/home/index.vue'),
        name: 'Documentation',
        meta: { title: '数据概览', icon: 'homepage', affix: true },
      },
    ],
  },
  {
    path: '/trendAnalysis',
    component: Layout,
    redirect: '/trendAnalysis/trend',
    children: [
      {
        path: 'trend',
        component: () => import('@/views/visitor-analysis/trend-analysis/index.vue'),
        name: 'trend',
        meta: { title: '趋势分析', icon: 'trend', affix: true },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior: () => ({ top: 0, left: 0 }),
  routes: constantRoutes as RouteRecordRaw[],
})

let dynamicRouteNames: string[] = []

export function resetRouter() {
  dynamicRouteNames.forEach((name) => {
    if (router.hasRoute(name)) {
      router.removeRoute(name)
    }
  })
  dynamicRouteNames = []
}

export function markDynamicRoutes(names: string[]) {
  dynamicRouteNames = names
}

// vue-router 4+ 的守卫用返回值表达结果，next() 已废弃（会打印 deprecated 警告）。
// 这里只有副作用、不改变导航，所以不返回任何值即为放行。
router.beforeEach((to) => {
  const appStore = useAppStore()
  const hideByMeta = shouldHideSidebarByMeta(to)
  const hideByPath = hideSidebarPathNames.includes(String(to.name || ''))
  const shouldOpen = !(hideByMeta || hideByPath)
  if (appStore.sidebarIconFull !== shouldOpen) {
    appStore.setSidebarIconFull(shouldOpen)
  }
  if (appStore.sidebar.opened !== shouldOpen) {
    appStore.toggleSideBar(shouldOpen)
  }
})

export default router
