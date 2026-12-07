import request from '@/utils/requestManage'

export interface IdentityTypeItem {
  identityType?: string
  typeName?: string
  category?: string
  description?: string
  isSystem?: boolean
  createTime?: string
  updateTime?: string
}

export interface ProjectConfig {
  idmVersion?: string
  enableIdentityBind?: boolean
  enableIdentityUnbind?: boolean
  mergeBackfillWindowDays?: number
  mergeStrategy?: string
  enableCache?: boolean
  cacheTtlMinutes?: number
  cacheMaxSize?: number
  status?: number
}

export interface IdentityConstraintItem {
  id?: string
  identityType?: string
  constraintType?: string
  maxCount?: number
  overflowStrategy?: string
  priority?: number
  enableBind?: boolean
  enableUnbind?: boolean
  status?: number
  createTime?: string
  updateTime?: string
}

export interface MergeRecordItem {
  mergeId?: string
  projectName?: string
  userIdKeep?: string
  userIdMerge?: string
  mergeReason?: string
  status?: string
  costMs?: number
  plannedMergeTime?: string
  operator?: string
  createTime?: string
  errorMsg?: string
  remark?: string
  generatedRemark?: string
  /** 合并场景说明（其它说明） */
  scenarios?: string
  /** 场景名称，展示在原因后面 */
  scenarioName?: string
  /** 合并原因补充说明 */
  reasonRemark?: string
  identityDetails?: MergeDetailItem[]
  anoDetails?: MergeDetailItem[]
  loginDetails?: MergeDetailItem[]
  transitiveDetails?: MergeDetailItem[]
}

export interface MergeDetailItem {
  identityType?: string
  oldUserId?: string
  newUserId?: string
  action?: string
  skipReason?: string
}

export interface MergeStats {
  fail?: number | null
  failRate?: number | null
  statusStats?: Record<string, number>
  reasonStats?: Record<string, number>
  timeStats?: Record<string, number>
}

export interface MergeChainItem {
  mergeId?: string
  projectName?: string
  userIdKeep?: string
  userIdMerge?: string
  mergeReason?: string
  status?: string
  createTime?: string
  plannedMergeTime?: string
  planMergeTime?: string
  generatedRemark?: string
  remark?: string
  mergeRemark?: string
  /** 合并场景说明（合并说明主行） */
  scenarios?: string
  /** 合并原因补充说明（合并说明次行） */
  reasonRemark?: string
  /** 图谱组件直出字段，接口有则渲染，缺失则对应节点不生成 */
  scenarioName?: string
  errorMsg?: string
  triggerEvent?: string
  triggerLoginId?: string
  triggerIdentityType?: string
  triggerIdentityValue?: string
  triggerAnonymousId?: string
  mergeAnonymousId?: string
  operator?: string
  /** 合并用户侧 SDK（js / ios / android 等），展示在设备下方 */
  mergeLib?: string
  /** 保留用户侧 SDK，展示在账号下方 */
  triggerLib?: string
  /** 被合并用户展示名，如「设备：xxx」 */
  mergeDisplayName?: string
  /** 保留用户展示名，如「账号：138****0131」 */
  keepDisplayName?: string
  /** 产品名 */
  productName?: string
}

export interface MergeChainResult {
  finalUser?: string
  chain?: MergeChainItem[]
}

export interface PageMergeResult {
  list?: MergeRecordItem[]
  total?: number
}

export function getProjectConfig(params: { projectName?: string }) {
  return request<ProjectConfig>({
    url: '/userassoc/config/project/get',
    method: 'post',
    data: params,
  })
}

export function saveProjectConfig(params: Record<string, unknown>) {
  return request({
    url: '/userassoc/config/project/save',
    method: 'post',
    data: params,
  })
}

export function listIdentityConstraint(params: { projectName?: string }) {
  return request<IdentityConstraintItem[]>({
    url: '/userassoc/config/identity/list',
    method: 'post',
    data: params,
  })
}

export function saveIdentityConstraint(params: Record<string, unknown>) {
  return request({
    url: '/userassoc/config/identity/save',
    method: 'post',
    data: params,
  })
}

export function deleteIdentityConstraint(params: { projectName?: string; identityType?: string }) {
  return request({
    url: '/userassoc/config/identity/delete',
    method: 'post',
    data: params,
  })
}

export function listIdentityType(params: Record<string, unknown> = {}) {
  return request<IdentityTypeItem[]>({
    url: '/userassoc/config/identityType/list',
    method: 'post',
    data: params,
  })
}

export function saveIdentityType(params: Record<string, unknown>) {
  return request({
    url: '/userassoc/config/identityType/save',
    method: 'post',
    data: params,
  })
}

export function deleteIdentityType(params: { identityType?: string }) {
  return request({
    url: '/userassoc/config/identityType/delete',
    method: 'post',
    data: params,
  })
}

export function reloadConfig(params: Record<string, unknown> = {}) {
  return request({
    url: '/userassoc/config/reload',
    method: 'post',
    data: params,
  })
}

export function pageMerge(params: Record<string, unknown>) {
  return request<PageMergeResult>({
    url: '/userassoc/merge/page',
    method: 'post',
    data: params,
  })
}

export function mergeDetail(params: { projectName?: string; mergeId?: string }) {
  return request<MergeRecordItem>({
    url: '/userassoc/merge/detail',
    method: 'post',
    data: params,
  })
}

export function mergeStats(params: Record<string, unknown>) {
  return request<MergeStats>({
    url: '/userassoc/merge/stats',
    method: 'post',
    data: params,
  })
}

export function manualMerge(params: Record<string, unknown>) {
  return request<{ mergeId?: string; status?: string; costMs?: number }>({
    url: '/userassoc/merge/manual',
    method: 'post',
    data: params,
  })
}

/** 按项目 + 用户 ID 查询合并链路（含最终归属主用户） */
export function mergeChain(params: { projectName?: string; userId?: string }) {
  return request<MergeChainResult>({
    url: '/userassoc/merge/chain',
    method: 'post',
    data: params,
  })
}
