import * as echarts from 'echarts'


type MapName = 'china' | 'world'

/** 同一张图只注册一次；并发调用共用同一个 Promise，避免重复 fetch */
const pending = new Map<MapName, Promise<void>>()
const registered = new Set<MapName>()

export function isMapRegistered(name: MapName) {
  return registered.has(name)
}

export function ensureGeoMap(name: MapName): Promise<void> {
  if (registered.has(name)) return Promise.resolve()
  const running = pending.get(name)
  if (running) return running

  // base 用 import.meta.env.BASE_URL，兼容部署在子路径下的情况（vite 配置里 base 是 './'）
  const base = import.meta.env.BASE_URL || './'
  const url = `${base.endsWith('/') ? base : base + '/'}map/${name}.json`

  const task = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`加载地图失败: ${url} (${res.status})`)
      return res.json()
    })
    .then((geoJson) => {
      echarts.registerMap(name, geoJson as Parameters<typeof echarts.registerMap>[1])
      registered.add(name)
    })
    .catch((err) => {
      // 注册失败不要让整页崩掉：图表区留空，其余（表格、榜单）照常工作
      console.error('[geo-map] 地图注册失败，地图区域将留空：', err)
    })
    .finally(() => {
      pending.delete(name)
    })

  pending.set(name, task)
  return task
}
