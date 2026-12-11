import request from '@/utils/request'

export function getBotOverviewApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotOverview', method: 'post', data: params })
}

export function getBotCategoryApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotCategory', method: 'post', data: params })
}

export function getBotAreaApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotArea', method: 'post', data: params })
}

export function getBotEngineSummaryApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotEngineSummary', method: 'post', data: params })
}

export function getBotEnginePagesApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotEnginePages', method: 'post', data: params })
}

export function getAiCrawlerSummaryApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getAiCrawlerSummary', method: 'post', data: params })
}

export function getAiCrawlerPagesApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getAiCrawlerPages', method: 'post', data: params })
}

export function getBotIpDetailApi(params: Record<string, unknown>) {
  return request({ url: '/bot/getBotIpDetail', method: 'post', data: params })
}
