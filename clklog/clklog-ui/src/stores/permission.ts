import type { RouteRecordRaw } from 'vue-router'
import { defineStore } from 'pinia'
import router, { constantRoutes, markDynamicRoutes, resetRouter } from '@/router'
import asyncRoutes from '@/router/async-routes'
import { Layout } from '@/router/layout'
import type { MenuItem } from '@/types/app'
import { EXTRA_URI_PATHS } from '@/utils/menu'
import { loadView } from '@/utils/load-view'
import { resolveRoutePath } from '@/utils/path'
import { isExternal } from '@/utils/validate'

export type AppRouteRecordRaw = Omit<RouteRecordRaw, 'children' | 'name' | 'redirect'> & {
  hidden?: boolean
  alwaysShow?: boolean
  noShowingChildren?: boolean
  name?: string
  redirect?: string
  children?: AppRouteRecordRaw[]
}

const CHILD_REDIRECT_MAP: Record<string, string> = {
  userTag: 'userTag/list',
  userGroup: 'userGroup/list',
  userportrait: 'userportrait/list',
  userReview: 'userReview/list',
}

function isHttpOrHttps(url: string) {
  return isExternal(url)
}

function isHiddenFlag(val: unknown) {
  return val === true || val === 'true' || val === 1 || val === '1'
}

function isVisible(menu?: MenuItem) {
  return !isHiddenFlag(menu?.hidden)
}

function getFirstVisibleChild(node: MenuItem) {
  if (!Array.isArray(node.children)) return null
  return (
    node.children.find((c) => isVisible(c) && !isExternal(c.path || '')) ||
    node.children.find((c) => isVisible(c)) ||
    null
  )
}

/**
 * @param baseFullPath 该菜单自身的绝对路径（含所有祖先前缀）。
 * 必须传绝对路径：vue-router 4+ 的相对 redirect 是按「跳转前所在页面」解析的，不是按父路由，
 * 拼不全前缀就会跳到 /userTag/list 这种顶层路径上去。
 */
function getFirstChildFullPath(item: MenuItem, baseFullPath: string) {
  if (!Array.isArray(item.children)) return null
  let node = getFirstVisibleChild(item)
  if (!node) return null
  let fullPath = resolveRoutePath(baseFullPath, node.path)
  while (node && Array.isArray(node.children) && node.children.length > 0) {
    const next = getFirstVisibleChild(node)
    if (!next) break
    node = next
    fullPath = resolveRoutePath(fullPath, node.path)
  }
  return isVisible(node) && !isExternal(fullPath) ? fullPath : null
}

function collectRouteNames(routes: AppRouteRecordRaw[], into: Set<string>) {
  routes.forEach((route) => {
    if (typeof route.name === 'string' && route.name) into.add(route.name)
    if (route.children?.length) collectRouteNames(route.children, into)
  })
}

function uniquifyRouteNames(routes: AppRouteRecordRaw[], used: Set<string>) {
  routes.forEach((route) => {
    const preferred =
      (typeof route.name === 'string' && route.name) ||
      `route-${String(route.path || 'unnamed').replace(/\W+/g, '_')}`
    let name = preferred
    let i = 2
    while (used.has(name)) {
      name = `${preferred}__${i++}`
    }
    used.add(name)
    route.name = name
    if (route.children?.length) uniquifyRouteNames(route.children, used)
  })
}

/** Vue Router 4+ 顶层 path 必须以 / 开头；子路由保持相对路径 */
function toRootPath(path: string) {
  if (!path) return '/'
  if (isHttpOrHttps(path)) return path
  return path.startsWith('/') ? path : `/${path}`
}

function buildMeta(item: MenuItem, hidden: boolean, hideSidebar: boolean) {
  return {
    title: item.name,
    icon: item.icon,
    hidden,
    hideSidebar,
  }
}

function convertToRoutes(
  menuList: MenuItem[],
  isRoot = true,
  parentHidden = false,
  parentFullPath = '',
): AppRouteRecordRaw[] {
  const routes: AppRouteRecordRaw[] = []
  menuList.forEach((item) => {
    const hidden = isHiddenFlag(item.hidden)
    const hideSidebar = !hidden && !parentHidden && item.hideSidebar === true
    const nestedHidden = parentHidden || hidden
    // 路由记录里子路由仍保持相对 path（vue-router 自己会按父记录拼），
    // 但 redirect 必须是绝对路径，所以这里另外算一份带全部祖先前缀的 fullPath 往下传。
    const fullPath = isHttpOrHttps(item.path)
      ? item.path
      : isRoot
        ? toRootPath(item.path)
        : resolveRoutePath(parentFullPath, item.path)
    const childrenRoutes = item.children
      ? convertToRoutes(item.children, false, nestedHidden, fullPath)
      : []

    if (item.componentUri === 'Layout') {
      const routePath = isRoot ? toRootPath(item.path) : item.path
      const route: AppRouteRecordRaw = {
        alwaysShow: false,
        path: routePath,
        name: item.component || `layout-${item.path}`,
        component: Layout,
        meta: buildMeta(item, hidden, hideSidebar),
        hidden,
      }
      const firstChildPath = getFirstChildFullPath(item, fullPath)
      if (firstChildPath && !isExternal(firstChildPath)) route.redirect = firstChildPath
      if (childrenRoutes.length > 0) {
        childrenRoutes.forEach((child) => {
          const name = String(child.name || '')
          const mapped = CHILD_REDIRECT_MAP[name]
          // v2 写的是相对路径（'userTag/list'），由 vue-router 3 按父记录解析；
          // vue-router 4+ 按当前页面解析，所以这里先拼成绝对路径。
          if (mapped) {
            child.redirect = resolveRoutePath(fullPath, mapped)
          }
        })
        route.children = childrenRoutes
      }
      routes.push(route)
      return
    }

    let newPath = isRoot ? toRootPath(item.path) : item.path
    if (item.externalLink && !isHttpOrHttps(item.path)) {
      newPath = window.location.origin + item.path
    }
    const viewRoute: AppRouteRecordRaw = {
      path: isRoot && !isExternal(String(newPath)) ? '' : newPath,
      name: item.component || `view-${newPath}`,
      component: loadView(item.componentUri),
      meta: buildMeta(item, hidden, hideSidebar),
      hidden,
    }
    if (childrenRoutes.length > 0) {
      viewRoute.children = childrenRoutes
      const firstChildPath = getFirstChildFullPath(item, fullPath)
      if (firstChildPath && !isExternal(firstChildPath)) viewRoute.redirect = firstChildPath
    }

    // 顶层业务页必须包 Layout，否则 App.vue 的 RouterView 会直接渲染页面，没有侧栏和顶栏。
    // 「默认权限（勿删）」这类 hidden 菜单经常是 /index + 首页组件，会抢先匹配并导致整栏消失。
    if (isRoot && !isExternal(String(newPath))) {
      routes.push({
        alwaysShow: false,
        path: newPath,
        name: item.component ? `layout-${item.component}` : `layout-${newPath}`,
        component: Layout,
        meta: buildMeta(item, hidden, false),
        hidden,
        children: [viewRoute],
      })
    } else {
      viewRoute.path = newPath
      routes.push(viewRoute)
    }
  })
  return routes
}

function convertToUriRoutes(menuList: MenuItem[], parentPath = '', isRoot = true): string[] {
  let uriRoutes: string[] = []
  menuList.forEach((item) => {
    if (isRoot && isHiddenFlag(item.hidden) && item.componentUri !== 'Layout') {
      return
    }
    let currentPath = item.path
    if (!isHttpOrHttps(item.path)) {
      currentPath = resolveRoutePath(parentPath, item.path)
    }
    if (item.componentUri !== 'Layout') {
      uriRoutes.push(currentPath)
    }
    if (item.children) {
      uriRoutes = uriRoutes.concat(convertToUriRoutes(item.children, currentPath, false))
    }
  })
  return uriRoutes
}

function cloneForRouter(routes: AppRouteRecordRaw[]): AppRouteRecordRaw[] {
  const result: AppRouteRecordRaw[] = []
  routes.forEach((route) => {
    if (isExternal(String(route.path || ''))) return
    const copy: AppRouteRecordRaw = { ...route }
    if (copy.redirect && isExternal(String(copy.redirect))) {
      delete copy.redirect
    }
    if (copy.children?.length) {
      const children = cloneForRouter(copy.children)
      if (children.length > 0) copy.children = children
      else delete copy.children
    }
    result.push(copy)
  })
  return result
}

function parseUriRoutes(): string[] | null {
  try {
    const raw = localStorage.getItem('uriRoutes')
    return raw ? (JSON.parse(raw) as string[]) : null
  } catch {
    return null
  }
}

export const usePermissionStore = defineStore('permission', {
  state: () => ({
    routes: [] as AppRouteRecordRaw[],
    addRoutes: [] as AppRouteRecordRaw[],
    uriRoutes: parseUriRoutes(),
    addedRouteNames: [] as string[],
  }),
  actions: {
    /** 删减版没有动态菜单，登录后挂上与 clklog-v2 相同的静态路由 */
    generateStaticRoutes() {
      this.setRoutes(asyncRoutes as AppRouteRecordRaw[])
      router.addRoute({
        path: '/:pathMatch(.*)*',
        name: 'CatchAll',
        redirect: '/index',
      })
      if (!this.addedRouteNames.includes('CatchAll')) {
        this.addedRouteNames.push('CatchAll')
        markDynamicRoutes(this.addedRouteNames)
      }
      return asyncRoutes
    },
    generateAsyncRoutes(menuList: MenuItem[]) {
      const rawMenuList = Array.isArray(menuList)
        ? (JSON.parse(JSON.stringify(menuList)) as MenuItem[])
        : []
      localStorage.setItem('menuList', JSON.stringify(rawMenuList))
      const accessedRoutes = convertToRoutes(rawMenuList)
      const usedNames = new Set<string>()
      collectRouteNames(constantRoutes as AppRouteRecordRaw[], usedNames)
      uniquifyRouteNames(accessedRoutes, usedNames)
      const uriRoutes = convertToUriRoutes(rawMenuList).concat(EXTRA_URI_PATHS)
      this.uriRoutes = uriRoutes
      localStorage.setItem('uriRoutes', JSON.stringify(uriRoutes))
      this.setRoutes(accessedRoutes)
      return accessedRoutes
    },
    setRoutes(routes: AppRouteRecordRaw[]) {
      resetRouter()
      this.addRoutes = routes
      this.routes = (constantRoutes as AppRouteRecordRaw[]).concat(routes)
      const routerRoutes = cloneForRouter(routes)
      const names: string[] = []
      routerRoutes.forEach((route) => {
        router.addRoute(route as RouteRecordRaw)
        if (typeof route.name === 'string') {
          names.push(route.name)
        }
      })
      this.addedRouteNames = names
      markDynamicRoutes(names)
    },
  },
})
