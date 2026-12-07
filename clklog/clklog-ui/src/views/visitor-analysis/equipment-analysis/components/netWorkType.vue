<script setup lang="ts">
/**
 * 设备分析-网络设备类型（v2 views/visitor-analysis/equipment-analysis/components/netWorkType.vue）。
 * 父组件通过 ref 调 equipmentTableEvent / PagingEvent / initCurrentPage，并直接写 currentPage。
 */
import { getCurrentInstance, ref } from 'vue'
import flowPoint from '@/components/flowPoint/index.vue'

interface DeviceRow {
  device?: string
  pv?: number
  pvRate?: number
  visitCount?: number
  uv?: number
  newUv?: number
  newUvRate?: number
  ipCount?: number
  avgPv?: number
  avgVisitTime?: number
  bounceRate?: number
}

interface DevicePayload {
  rows?: DeviceRow[]
  total?: number
}

/** 复刻 v2 src/filters/index.js 的 percenTable 过滤器（falsy 返回 0，不是 '--'） */
function percenTableFilter(s: unknown): string | number {
  if (s == 1) return '100%'
  if (s) return (Number(s) * 100).toFixed(2) + '%'
  return 0
}

/**
 * 复刻 v2 src/filters/index.js 的 formatTime 过滤器
 * （比 @/utils/format 的同名函数多一步 Math.floor，falsy 返回 '--'）。
 */
function formatTimeFilter(seconds: unknown): string {
  if (seconds) {
    const total = Math.floor(Number(seconds))
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total - hours * 3600) / 60)
    const rest = total - hours * 3600 - minutes * 60
    const pad = (n: number) => (n < 10 ? `0${n}` : String(n))
    return `${pad(hours)}:${pad(minutes)}:${pad(rest)}`
  }
  return '--'
}

/**
 * 复刻 v2 src/filters/index.js 的 averageRules 过滤器（整数原样 / 非整数 Math.ceil / falsy '--'）。
 * 与 @/utils/percent 的同名函数实现不同，不能混用。
 */
function averageRulesFilter(num: unknown): number | string {
  if (num) {
    const n = Number(num)
    if (Number.isInteger(n)) return n
    return Math.ceil(n)
  }
  return '--'
}

const proxy = getCurrentInstance()?.proxy

const emit = defineEmits<{
  (e: 'currentPage', val: Record<string, unknown>): void
}>()

const equipmentList = ref<DeviceRow[]>([])
const pv = ref(false)
const visitCount = ref(false)
const newUv = ref(false)
const uv = ref(false)
const ipCount = ref(false)
const avgPv = ref(false)
const avgVisitTime = ref(false)
const bounceRate = ref(false)
const pvRate = ref(false)
const newUvRate = ref(false)

const current = ref<{
  size: number
  page: number
  sortName: string | null
  sortOrder: string | null
}>({
  size: 10,
  page: 1,
  sortName: null,
  sortOrder: null,
})
const currentPage = ref(1)
const total = ref(0)
const pageSize = ref(10)

function equipmentTableEvent(
  val: DevicePayload,
  _params: Record<string, unknown>,
  _pageNum: number,
) {
  equipmentList.value = val.rows || []
  total.value = val.total ?? 0
}

function PagingEvent(res: DevicePayload) {
  // 分页事件
  equipmentList.value = res.rows || []
  total.value = res.total ?? 0
}

function getIndex($index: number) {
  return (currentPage.value - 1) * pageSize.value + $index + 1
}

function sortChange(e: { prop?: string | null; order?: string | null }) {
  if (e.order && e.order == 'ascending') {
    // 降序
    current.value.sortName = e.prop ?? null
    current.value.sortOrder = 'asc'
    emit('currentPage', { ...current.value })
  } else if (e.order && e.order == 'descending') {
    // 升序
    current.value.sortName = e.prop ?? null
    current.value.sortOrder = 'desc'
    emit('currentPage', { ...current.value })
  } else {
    current.value.sortName = null
    current.value.sortOrder = null
    emit('currentPage', { ...current.value })
  }
}

function handleSizeChange(val: number) {
  current.value.size = val
  emit('currentPage', { ...current.value })
}

function handleCurrentChange(val: number) {
  current.value.page = val
  emit('currentPage', { ...current.value })
}

function initCurrentPage() {
  currentPage.value = 1
}

function flowPointEvent(val: string[]) {
  if (val.length > 0) {
    pv.value = val.includes('pv')
    visitCount.value = val.includes('visitCount')
    newUv.value = val.includes('newUv')
    uv.value = val.includes('uv')
    ipCount.value = val.includes('ipCount')
    avgPv.value = val.includes('avgPv')
    avgVisitTime.value = val.includes('avgVisitTime')
    bounceRate.value = val.includes('bounceRate')
    pvRate.value = val.includes('pvRate')
    newUvRate.value = val.includes('newUvRate')
  }
}

// currentPage 也要暴露：父组件里有 this.$refs.equipmentTable.currentPage = 1 这种直接赋值
defineExpose({ equipmentTableEvent, PagingEvent, initCurrentPage, currentPage })
</script>

<template>
  <div>
    <div class="chartsIcon public-hoverItem">
      <div class="public-firstHead">设备分析</div>
      <flowPoint @flow-point="flowPointEvent" />

      <div>
        <div class="public-Table-minHeight">
          <el-table
            :data="equipmentList"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe ' }"
            :cell-style="{ textAlign: 'center' }"
            border
            class="public-radius"
            style="width: 100%"
            @sort-change="sortChange($event)"
          >
            <el-table-column
              label="序号"
              type="index"
              :width="proxy?.$fixedWidth.FwIndex"
              align="center"
            >
              <template #default="scope">
                <span v-text="getIndex(scope.$index)"> </span>
              </template>
            </el-table-column>
            <el-table-column prop="device" label="设备类型" width="150" />

            <el-table-column prop="date" label="流量基础指标">
              <el-table-column v-if="pv" prop="pv" label="浏览量" sortable="custom" />
              <el-table-column
                v-if="pvRate"
                prop="pvRate"
                label="浏览量占比"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ percenTableFilter(row.pvRate) }}
                </template>
              </el-table-column>
              <el-table-column
                v-if="visitCount"
                prop="visitCount"
                label="访问次数"
                sortable="custom"
              />
              <el-table-column v-if="uv" prop="uv" label="访客数" sortable="custom" />
              <el-table-column v-if="newUv" prop="newUv" label="新访客数" sortable="custom" />

              <el-table-column
                v-if="newUvRate"
                prop="newUvRate"
                label="新访客数占比"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ percenTableFilter(row.newUvRate) }}
                </template>
              </el-table-column>
              <el-table-column v-if="ipCount" prop="ipCount" label="IP数" sortable="custom" />
            </el-table-column>
            <el-table-column prop="date" label="流量质量指标">
              <el-table-column
                v-if="bounceRate"
                prop="bounceRate"
                label="跳出率"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ percenTableFilter(row.bounceRate) }}
                </template>
              </el-table-column>
              <el-table-column
                v-if="avgVisitTime"
                prop="avgVisitTime"
                label="平均访问时长"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ formatTimeFilter(row.avgVisitTime) }}
                </template>
              </el-table-column>
              <el-table-column
                v-if="avgPv"
                prop="avgPv"
                label="平均访问页数"
                sortable="custom"
              >
                <template #default="{ row }">
                  {{ averageRulesFilter(row.avgPv) }}
                </template>
              </el-table-column>
            </el-table-column>
          </el-table>
        </div>
        <div class="block">
          <el-pagination
            v-model:current-page="currentPage"
            next-text="下一页"
            :page-sizes="[10, 20, 30, 40]"
            :page-size="pageSize"
            layout=" total,sizes, prev, pager, next, jumper"
            :total="total"
            @size-change="handleSizeChange"
            @current-change="handleCurrentChange"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
// v2 这里是 ::v-deep { @import el-pagination.scss } + @import custom-select.scss
// 两个文件 v3 都已在 styles/index.scss 全局引入，这里不再重复

.chartStyle {
  width: 50%;
  height: 400px;
}

.chartsIcon {
  box-sizing: border-box;

  padding-top: 1px;
  min-height: 600px;
  background: #fff;
  border-radius: 6px;
  padding: 22px;
}
</style>
