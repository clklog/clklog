import request from '@/utils/request'

export interface SubscribeProfile {
  clientId?: string
  subscribed?: boolean
  remark?: string
  projectType?: string
  receiveNotification?: boolean
  [key: string]: unknown
}

export function profileApi() {
  return request<SubscribeProfile>({
    url: '/profile',
    method: 'get',
  })
}

export function subscribeActiveApi(params: Record<string, unknown>) {
  return request({
    url: '/profile/subscribe',
    method: 'post',
    data: params,
  })
}

export function subscribeApi(params: Record<string, unknown>) {
  return request({
    url: '/info/subscribe',
    method: 'post',
    data: params,
  })
}

export function skipsubscriptionApi(params: { clientId?: string }) {
  return request({
    url: '/info/skip-subscription',
    method: 'post',
    data: params,
  })
}
