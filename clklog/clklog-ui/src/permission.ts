import NProgress from 'nprogress'
import type { RouteLocationRaw } from 'vue-router'
import router from '@/router'
import { getToken } from '@/utils/auth'
import getPageTitle from '@/utils/get-page-title'
import { getVisibleRouteTitle } from '@/utils/route-meta'
import { usePermissionStore } from '@/stores/permission'

NProgress.configure({ showSpinner: false })

const whiteList = ['/login', '/auth-redirect']

type GuardResult = RouteLocationRaw | undefined

/**
 * 删减版沿用 clklog-v2：有 token 即可进入静态菜单，不按后端菜单做路径白名单。
 */
router.beforeEach((to): GuardResult => {
  NProgress.start()
  const permissionStore = usePermissionStore()
  document.title = getPageTitle(getVisibleRouteTitle(to, permissionStore.routes))

  if (!getToken()) {
    if (whiteList.includes(to.path)) return undefined
    NProgress.done()
    return to.path === '/NoPermission' ? '/login' : `/login?redirect=${to.path}`
  }

  if (to.path === '/login') {
    NProgress.done()
    return { path: '/' }
  }

  if (permissionStore.addRoutes.length > 0) return undefined

  permissionStore.generateStaticRoutes()
  return { path: to.path, query: to.query, hash: to.hash, replace: true }
})

router.afterEach(() => {
  NProgress.done()
})

router.onError((error, to, from) => {
  NProgress.done()
  console.error('[router] 导航出错', { to: to.fullPath, from: from.fullPath }, error)
})
