import request from '@/utils/request'

/** 首页 Top10 搜索词（clklog-v2 getSearchWordApi） */
export function getSearchWordApi(params: Record<string, unknown>) {
  return request({
    url: '/searchword/getSearchWordTop10',
    method: 'post',
    data: params,
  })
}

export function getInternalSearchWordDetailApi(params: Record<string, unknown>) {
  return request({
    url: '/internalsearchword/getInternalSearchWordDetail',
    method: 'post',
    data: params,
  })
}

/** 站外搜索词详情（v2 api/trackingapi/searchword.js getSearchWordDetailApi） */
export function getSearchWordDetailApi(params: Record<string, unknown>) {
  return request({ url: '/searchword/getSearchWordDetail', method: 'post', data: params })
}
