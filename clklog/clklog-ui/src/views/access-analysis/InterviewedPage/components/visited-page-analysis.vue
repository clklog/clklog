<script setup lang="ts">
/**
 * 受访页面分析表格。
 *
 * 父组件 visitedpage.vue 通过 ref 调 initTableList()，并直接改 current.pageNum，
 * 所以这两个都要 defineExpose 出去。
 */
import { onBeforeUnmount, onMounted, reactive, ref, getCurrentInstance } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { blobDownloads, fileNameFromDisposition } from '@/utils/localDownloadUtil'
import { exportVisitUriDetailApi } from '@/api/trackingapi/download'
import visitPageDialog from './visited-list-dialog.vue'
import { getVisitUriDetailApi } from '@/api/trackingapi/visituri'
import { copyObj } from '@/utils/copy'
import { formatTime } from '@/utils/format'
import { makeTableCellCenterByIndex } from '@/utils/index'
import { bus } from '@/utils/event-bus'
import { useTrackingStore } from '@/stores/tracking'
import { useLatestOnly } from '@/composables/useLatestOnly'

const proxy = getCurrentInstance()?.proxy
const trackingStore = useTrackingStore()
const { next, isLatest } = useLatestOnly()

interface UriRow {
  title?: string
  uri?: string
  avgVisitTime?: number
  exitRate?: number
  [key: string]: unknown
}
interface UriPageResult {
  rows?: UriRow[]
  total?: number
}
interface CurrentParams {
  pageSize: number
  pageNum: number
  sortName: string | null
  sortOrder: string | null
  searchParam: string
  [key: string]: unknown
}
type CheckboxGroupValue = (string | number)[]
type DownloadResponse = { data: BlobPart; headers?: unknown }

const loadingRefresh = ref(false)
// 默认值里的 index / uri / title 在模板里没有对应 checkbox，只会被带进导出的 cols
const channelList = ref<CheckboxGroupValue>(['index', 'uri', 'uv', 'ipCount', 'pv', 'title'])
const flowQuality = ref<CheckboxGroupValue>(['entryCount', 'avgVisitTime'])
const current = reactive<CurrentParams>({
  pageSize: 10,
  pageNum: 1,
  sortName: null,
  sortOrder: null,
  searchParam: '',
})
const total = ref(0)
const mergedArr = ref<string[]>([])

const uri = ref(false)
const uv = ref(false)
const pv = ref(false)
const ipCount = ref(false)
const exitCount = ref(false)
const avgVisitTime = ref(false)
const exitRate = ref(false)
const entryCount = ref(false)
const downPvCount = ref(false)

const vistedTableData = ref<UriRow[]>([])
const commonParams = ref<Record<string, unknown>>({})

const visitPageDialogRef = ref<{
  vistedApiEvent: (params: Record<string, unknown>) => void
} | null>(null)

const showTreeFlag = ref(false)
interface TreeDetail {
  uri?: string
  title?: string
  pv?: number
  uv?: number
  ipCount?: number
  entryCount?: number
  downPvCount?: number
  exitCount?: number
  avgVisitTime?: number
  exitRate?: number
  numRandom?: string
}
interface TreeNode {
  uri?: string
  title?: string
  segment?: string
  level?: number
  firstFlag?: string
  secondFlag?: boolean
  hasChildren?: boolean
  leafUri: TreeNode[]
  detail: TreeDetail
  loadingApi?: boolean
}
const treeList = ref<TreeNode[]>([])
const dialogUri = ref('')

// v2 的 `:cell-style="tableHeaderColor"`：「页面URL」列左对齐，其余居中。
// 该列固定是第 2 列（序号之后），所以按列下标判断等价，且返回的是对象而不是字符串。
const tableHeaderColor = makeTableCellCenterByIndex([], [1])

/** v2 filters/index.js 的 filterUrl 过滤器 */
function filterUrl(value?: string) {
  const regExp = /^(http:\/\/|https:\/\/|www\.)/
  return regExp.test(value || '')
}

/** v2 模板里的 `| formatTime`（filters 版会先 Math.floor） */
function formatTimeFilter(val?: number) {
  return formatTime(Math.floor(Number(val)))
}

/** v2 filters/index.js 的 percenTable：非法/0 值返回数字 0 */
function percenTable(s?: number): string | number {
  if (s == 1) return '100%'
  if (s) return (Number(s) * 100).toFixed(2) + '%'
  return 0
}

function flowPoint(val: string[]) {
  if (val.length > 0) {
    pv.value = val.includes('pv')
    uri.value = val.includes('uri')
    uv.value = val.includes('uv')
    ipCount.value = val.includes('ipCount')
    exitCount.value = val.includes('exitCount')
    avgVisitTime.value = val.includes('avgVisitTime')
    exitRate.value = val.includes('exitRate')
    downPvCount.value = val.includes('downPvCount')
    entryCount.value = val.includes('entryCount')
  }
}

function initShowTable() {
  mergedArr.value = []
  mergedArr.value = [...channelList.value, ...flowQuality.value].map(String)
  flowPoint(mergedArr.value)
}

function initTableList(row: Record<string, unknown>) {
  const token = next()
  loadingRefresh.value = true
  commonParams.value = copyObj(row)
  // Object.assign 的目标就是 current 本身，筛选条件会被写进 current 并保留
  const params = Object.assign(current, row)
  getVisitUriDetailApi(params)
    .then((res) => {
      if (!isLatest(token)) return
      loadingRefresh.value = false
      if (res?.data) {
        const data = res.data as UriPageResult
        vistedTableData.value = data.rows || []
        total.value = data.total || 0
        initShowTable()
      }
    })
    .catch(() => {
      if (!isLatest(token)) return
      loadingRefresh.value = false
      initShowTable()
    })
}

function handleClick() {
  current.pageNum = 1
  initTableList(commonParams.value)
}

function getIndex(index: number) {
  return (current.pageNum - 1) * current.pageSize + index + 1
}

// 条数
function handleSizeChange(val: number) {
  current.pageNum = 1
  current.pageSize = val
  initTableList(commonParams.value)
}

// 页数
function handleCurrentChange(val: number) {
  current.pageNum = val
  initTableList(commonParams.value)
}

function sortChange(e: { prop?: string | null; order?: string | null }) {
  if (e.order && e.order == 'ascending') {
    // 降序
    current.sortName = e.prop || null
    current.sortOrder = 'asc'
    initTableList(commonParams.value)
  } else if (e.order && e.order == 'descending') {
    // 升序
    current.sortName = e.prop || null
    current.sortOrder = 'desc'
    initTableList(commonParams.value)
  } else {
    current.sortName = null
    current.sortOrder = null
    initTableList(commonParams.value)
  }
}

function checkDialogEvent(uri?: string) {
  const params = copyObj(commonParams.value) as Record<string, unknown>
  params.uriPath = uri || dialogUri.value
  visitPageDialogRef.value?.vistedApiEvent(params)
}

function randomId() {
  return Array.from({ length: 16 }, () => Math.floor(Math.random() * 10)).join('')
}

function markLoadable(item: TreeNode) {
  item.leafUri = item.leafUri || []
  item.detail = item.detail || {}
  if (!item.detail.numRandom) {
    item.detail.numRandom = `${item.detail.uri || item.uri || ''}${randomId()}`
  }
  // 还没有子节点的路径，交给表格 lazy 展开时再请求
  if (!item.leafUri.length && item.title !== '更多') item.hasChildren = true
}

function stampTree(list: TreeNode[], level = 1) {
  list.forEach((item) => {
    item.level = level
    markLoadable(item)
    if (item.leafUri.length) stampTree(item.leafUri, level + 1)
  })
}

function treeListEvent(val: TreeNode[], params: Record<string, unknown>) {
  commonParams.value = params
  const list = Array.isArray(val) ? val : []
  list.forEach((item) => {
    item.segment = item.uri
    item.firstFlag = 'istrue'
    markLoadable(item)
    stampTree(item.leafUri)
  })
  treeList.value = list
}

function pathSegment(uri?: string) {
  const value = uri || ''
  if (value.includes('.com/#')) return value.split('.com/#')[1] || '/'
  if (value.includes('.com/')) return value.split('.com/')[1] || '/'
  return value || '/'
}

function loadTreeChildren(row: TreeNode, _treeNode: unknown, resolve: (rows: TreeNode[]) => void) {
  const uriPath = String(row.detail?.uri || row.uri || '')
  const params = copyObj(commonParams.value) as Record<string, unknown>
  params.uriPath = uriPath
  params.pageSize = 10
  params.pageNum = 1
  dialogUri.value = uriPath
  getVisitUriDetailApi(params)
    .then((res) => {
      if (res?.code != 200) {
        resolve([])
        return
      }
      const data = res.data as { rows?: UriRow[]; total?: number } | undefined
      const rows = [...(data?.rows || [])]
      if ((data?.total || 0) > 10) rows.push({ title: '更多', uri: uriPath })
      const level = (row.level || 0) + 1
      resolve(
        rows.map((item, index) => {
          const originUri = item.title === '更多' ? uriPath : item.uri || ''
          const node: TreeNode = {
            uri: `${originUri}${index + 1}`,
            title: item.title,
            segment: item.title === '更多' ? '' : pathSegment(item.uri),
            level,
            firstFlag: 'istrue',
            secondFlag: true,
            hasChildren: item.title !== '更多',
            leafUri: [],
            detail: { ...item, uri: originUri, numRandom: `${originUri}${randomId()}` },
          }
          return node
        }),
      )
    })
    .catch(() => resolve([]))
}

function showManualAddIcon(row: TreeNode) {
  return !!(row.leafUri && row.leafUri.length == 0 && !row.firstFlag && !row.hasChildren)
}

function treeRowClassName({ row }: { row: TreeNode }) {
  return showManualAddIcon(row) ? 'manual-add-row' : ''
}

function getRowKeys(row: TreeNode) {
  return String(row.detail?.numRandom ?? '')
}

function headerCellClass({ column }: { column?: { label?: string } }) {
  return column?.label === '页面地址' ? 'align-left' : 'align-center'
}

function handleTree(row: TreeNode, event: string) {
  if (event == 'dialog') openTreeMore(row)
}

function expandChangeEvent(_row: TreeNode, _expanded: TreeNode[] | boolean) {
  // 子节点由 el-table 的 lazy load 拉取，展开事件不再重复请求
}

function openTreeMore(row: TreeNode) {
  dialogUri.value = row.uri || ''
  checkDialogEvent(dialogUri.value)
}

function sliceTypeFile(res: DownloadResponse) {
  const headers = res.headers as
    | ({ get?: (k: string) => unknown } & Record<string, unknown>)
    | undefined
  const fileName = String(
    headers?.['content-disposition'] || headers?.get?.('content-disposition') || '',
  )
  return fileNameFromDisposition(fileName)
}

function publicEventDown(val: Record<string, unknown>) {
  // 直接在 bus 传来的对象上写字段（没有拷贝）
  const params = val
  params.projectName = trackingStore.projectName
  params.cols = [...channelList.value, ...flowQuality.value].map(String)
  void (exportVisitUriDetailApi(params) as unknown as Promise<DownloadResponse>).then((res) => {
    const name = sliceTypeFile(res)
    blobDownloads(res.data, name)
  })
}

function handelChannelList() {
  initShowTable()
}
function handelFlowQuality() {
  initShowTable()
}

// mitt 只能传一个参数，负载就是 v2 `$bus.$emit("publicEventDown", commonData)` 的 commonData
const onPublicEventDown = (val: unknown) => publicEventDown(val as Record<string, unknown>)

onMounted(() => {
  bus.on('publicEventDown', onPublicEventDown)
})

onBeforeUnmount(() => {
  // v2 是 $off(["publicEventDown"])（会摘掉其它组件的同名监听），v3 只注销自己的 handler 引用
  bus.off('publicEventDown', onPublicEventDown)
})

defineExpose({ current, initTableList, initShowTable, treeListEvent })
</script>

<template>
  <div v-loading="loadingRefresh" class="chartsIcon public-hoverItem">
    <div class="public-firstHead" style="display: flex; justify-content: space-between">
      受访页面分析
      <div>
        <el-button size="small" :type="showTreeFlag ? 'primary' : 'default'" @click="showTreeFlag = true">
          平铺
        </el-button>
        <el-button size="small" :type="!showTreeFlag ? 'primary' : 'default'" @click="showTreeFlag = false">
          树状
        </el-button>
      </div>
    </div>

    <div class="flow-indicator public_indicator">
      <div class="flow-item">
        <div class="flow-title">流量基础指标</div>
        <el-checkbox-group v-model="channelList" class="checkBoxStyle" @change="handelChannelList">
          <el-checkbox value="pv">浏览量</el-checkbox>
          <el-checkbox value="uv">访客数</el-checkbox>
          <el-checkbox value="ipCount" style="margin-right: 0">IP数</el-checkbox>
        </el-checkbox-group>
      </div>
      <div class="flow-item setSpace">
        <div class="flow-title">流量质量指标</div>
        <el-checkbox-group v-model="flowQuality" class="checkBoxStyle" @change="handelFlowQuality">
          <el-checkbox value="entryCount">入口页次数</el-checkbox>
          <el-checkbox value="downPvCount">贡献下游浏览量</el-checkbox>
          <el-checkbox value="exitCount">退出页次数</el-checkbox>
          <el-checkbox value="avgVisitTime">页面平均浏览时长</el-checkbox>
          <el-checkbox value="exitRate">退出率</el-checkbox>
        </el-checkbox-group>
      </div>
    </div>
    <div style="display: flex; justify-content: flex-end; margin: 20px 0; height: 30px">
      <el-input
        v-model="current.searchParam"
        placeholder="请输入页面标题或页面URL"
        style="width: 300px"
        @keyup.enter="handleClick()"
      >
        <template #suffix>
          <el-icon class="el-input__icon el-icon-search" @click="handleClick()">
            <Search />
          </el-icon>
        </template>
      </el-input>
    </div>
    <div v-show="!showTreeFlag" class="public-Table-minHeight">
      <el-table
        :data="treeList"
        border
        class="public-radius"
        :row-key="getRowKeys"
        :row-class-name="treeRowClassName"
        lazy
        :load="loadTreeChildren"
        :tree-props="{ children: 'leafUri', hasChildren: 'hasChildren' }"
        :header-cell-style="{ background: '#f7fafe' }"
        :header-cell-class-name="headerCellClass"
        @expand-change="expandChangeEvent"
      >
        <el-table-column label="页面地址" width="400">
          <template #default="{ row }">
            <div v-if="showManualAddIcon(row)" class="tableName" @click="handleTree(row, '')">
              <img src="@/assets/images/add.png" alt="" />
            </div>
            <div class="tree-address">
              <div class="tree-title-row">
                <div v-if="row.title == '更多'" class="setMoreCon" @click="handleTree(row, 'dialog')">
                  更多受访页面...
                </div>
                <div v-else>{{ row.title || '' }}</div>
              </div>
              <div v-if="row.title != '更多'" :class="{ 'second-flag-segment-row': row.secondFlag }">
                {{ row.segment || '/' }}
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="流量基础指标">
          <el-table-column v-if="pv" align="center" prop="detail.pv" label="浏览量" />
          <el-table-column v-if="uv" align="center" prop="detail.uv" label="访客数" />
          <el-table-column v-if="ipCount" align="center" prop="detail.ipCount" label="IP数" />
        </el-table-column>
        <el-table-column label="流量质量指标">
          <el-table-column v-if="entryCount" align="center" prop="detail.entryCount" label="入口页次数" />
          <el-table-column v-if="downPvCount" align="center" prop="detail.downPvCount" label="贡献下游浏览量" />
          <el-table-column v-if="exitCount" align="center" prop="detail.exitCount" label="退出页次数" />
          <el-table-column v-if="avgVisitTime" align="center" label="页面平均浏览时长">
            <template #default="{ row }">
              <template v-if="row.detail?.title != '更多' && row.title != '更多'">
                {{ formatTimeFilter(row.detail?.avgVisitTime) }}
              </template>
            </template>
          </el-table-column>
          <el-table-column v-if="exitRate" align="center" label="退出率">
            <template #default="{ row }">
              <template v-if="row.detail?.title != '更多' && row.title != '更多'">
                {{ percenTable(row.detail?.exitRate) }}
              </template>
            </template>
          </el-table-column>
        </el-table-column>
      </el-table>
    </div>
    <div v-show="showTreeFlag">
      <div>
        <div class="public-Table-minHeight">
          <el-table
            :data="vistedTableData"
            border
            class="public-radius"
            style="width: 100%"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe ' }"
            :cell-style="tableHeaderColor"
            @sort-change="sortChange($event)"
          >
            <el-table-column label="序号" type="index" :width="proxy?.$fixedWidth.FwIndex" align="center">
              <template #default="scope">
                <span>{{ getIndex(scope.$index) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="页面URL" show-overflow-tooltip width="400">
              <template #default="scope">
                <div>
                  <div style="display: flex; justify-content: start; position: relative">
                    <div style="overflow: hidden; white-space: nowrap; text-overflow: ellipsis">
                      {{ scope.row.title }}
                    </div>
                  </div>
                  <div style="overflow: hidden; white-space: nowrap; text-overflow: ellipsis">
                    <a
                      v-if="filterUrl(scope.row.uri)"
                      :href="scope.row.uri"
                      style="color: #2c7be5"
                      target="_blank"
                      >{{ scope.row.uri }}</a
                    >
                    <a v-else>{{ scope.row.uri }}</a>
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="流量基础指标">
              <el-table-column v-if="pv" prop="pv" label="浏览量" sortable="custom" />
              <el-table-column v-if="uv" prop="uv" label="访客数" sortable="custom" />
              <el-table-column v-if="ipCount" prop="ipCount" label="IP数" sortable="custom" />
            </el-table-column>
            <el-table-column prop="date" label="流量质量指标">
              <el-table-column v-if="entryCount" prop="entryCount" label="入口页次数" sortable="custom" />
              <el-table-column
                v-if="downPvCount"
                prop="downPvCount"
                label="贡献下游浏览量"
                sortable="custom"
              />
              <el-table-column v-if="exitCount" prop="exitCount" label="退出页次数" sortable="custom" />
              <el-table-column
                v-if="avgVisitTime"
                prop="avgVisitTime"
                label="页面平均浏览时长"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ formatTimeFilter(row.avgVisitTime) }}
                </template>
              </el-table-column>
              <el-table-column v-if="exitRate" prop="exitRate" label="退出率" sortable="custom">
                <template #default="{ row }">
                  {{ percenTable(row.exitRate) }}
                </template>
              </el-table-column>
            </el-table-column>
          </el-table>
        </div>
        <div class="block">
          <el-pagination
            v-model:current-page="current.pageNum"
            next-text="下一页"
            :page-sizes="[10, 20, 30, 40]"
            :page-size="current.pageSize"
            layout="total, sizes, prev, pager, next, jumper"
            :total="total"
            @size-change="handleSizeChange"
            @current-change="handleCurrentChange"
          />
        </div>
      </div>
    </div>
    <visitPageDialog ref="visitPageDialogRef" />
  </div>
</template>

<style lang="scss" scoped>
// v2 是在 ::v-deep {} 里 @import 的，v3 的 @use 不能出现在嵌套块内，只能放在样式块顶部
@use '@/styles/components/el-checkbox.scss';
// v2 这里还 @import 了 el-pagination.scss，v3 已在 styles/index.scss 全局引入，不再重复引

:deep(.el-table .cell) {
  display: flex;
}

:deep(.el-table__expand-icon) {
  width: 16px;
  height: 16px;
  min-width: 16px;
  flex: 0 0 16px;
  box-sizing: border-box;
  padding: 0;
  margin-right: 6px;
  border: 0;
  background: url('../../../../assets/images/add.png') no-repeat center;
  background-size: 16px 16px;
  transform: none !important;
}

:deep(.el-table__expand-icon .el-icon) {
  opacity: 0;
  width: 16px;
  height: 16px;
}

:deep(.el-table__expand-icon--expanded) {
  background-image: url('../../../../assets/images/reduce.png');
  transform: none !important;
}

:deep(.el-table__placeholder) {
  width: 16px;
  height: 16px;
  margin-right: 6px;
  flex: 0 0 16px;
}

:deep(.manual-add-row .el-table__placeholder) {
  display: none;
}

:deep(.el-table__body td.is-center .cell) {
  justify-content: center;
}

:deep(.el-table__body td.is-left .cell),
:deep(.el-table__header th.align-left .cell) {
  justify-content: flex-start;
}

:deep(.el-table__header th.align-center .cell) {
  justify-content: center;
}

.setMoreCon {
  margin-left: 5px;
  display: flex;
  border: solid;
  border-radius: 15px;
  color: #2c7be5;
  font-size: 12px;
  padding: 5px;
  cursor: pointer;
}

.tableName {
  position: static;
  width: 16px;
  height: 16px;
  min-width: 16px;
  flex: 0 0 16px;
  box-sizing: border-box;
  margin-right: 6px;
  padding: 0;
  display: flex;
  align-items: center;
  cursor: pointer;

  img {
    display: block;
    width: 16px;
    height: 16px;
  }
}

.tree-address {
  min-width: 0;
  line-height: 20px;
}

.tree-title-row {
  display: flex;
  align-items: center;
}

.second-flag-segment-row {
  margin-left: 0;
}

:deep(.el-table__header) {
  // 使表格兼容 safari，不错位，表头宽度较小
  width: 100%;
  table-layout: fixed !important;
}

:deep(.el-table__body) {
  width: 100%;
  // 使表格兼容 safari，不错位
  table-layout: fixed !important;
}

.treeStyle {
  margin-left: 15px;
}

.chartsIcon {
  box-sizing: border-box;
  margin: 20px;
  padding-top: 1px;
  min-height: 461px;
  background: #fff;
  border-radius: 6px;
  padding: 22px;

  .flow-indicator {
    min-height: 58px;
    border: 1px solid #f0f0f5;
    border-radius: 6px;
    box-sizing: border-box;
    margin-top: 10px;

    .setSpace {
      margin-bottom: 12px;
    }

    .flow-item {
      display: flex;
      margin-top: 12px;
      margin-left: 10px;

      .flow-title {
        margin-right: 21px;
        font-size: 13px;
        font-weight: 400;
        line-height: 32px;
        color: #4d4d4d;
      }
    }

    .check_item {
      background-color: #ffffff;
      margin-left: 20px;
      height: 40px;
      border-radius: 4px;
      border: 1px solid #eee;
      display: flex;
      align-items: center;

      span {
        font-size: 14px;
        padding: 0 10px;
      }

      .checkBoxStyle {
        padding-right: 10px;
      }
    }
  }
}
</style>
