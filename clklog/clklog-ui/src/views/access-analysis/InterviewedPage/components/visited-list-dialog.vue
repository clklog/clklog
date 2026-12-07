<script setup lang="ts">
/** 受访页面「更多」弹窗，对应 clklog-v2 visted-dialog，只走 getVisitUriDetailList */
import { ref } from 'vue'
import { copyObj } from '@/utils/copy'
import { formatTime } from '@/utils/format'
import { percentage } from '@/utils/percent'
import { getVisitUriDetailApi } from '@/api/trackingapi/visituri'

interface UriRow {
  title?: string
  uri?: string
  pv?: number
  uv?: number
  ipCount?: number
  entryCount?: number
  downPvCount?: number
  exitCount?: number
  avgVisitTime?: number
  exitRate?: number
}

const dialogTableVisible = ref(false)
const gridData = ref<UriRow[]>([])
const total = ref(0)
const pageSize = ref(10)
const pageNum = ref(1)
const sortName = ref<string | null>(null)
const sortOrder = ref<string | null>(null)
const commonParams = ref<Record<string, unknown>>({})

function getIndex(index: number) {
  return (pageNum.value - 1) * pageSize.value + index + 1
}

function initApiEvent(params: Record<string, unknown>) {
  const query = copyObj(params) as Record<string, unknown>
  query.pageSize = pageSize.value
  query.pageNum = pageNum.value
  query.sortName = sortName.value
  query.sortOrder = sortOrder.value
  dialogTableVisible.value = true
  getVisitUriDetailApi(query)
    .then((res) => {
      if (res?.code != 200) return
      const data = res.data as { rows?: UriRow[]; total?: number } | undefined
      gridData.value = data?.rows || []
      total.value = data?.total || 0
    })
    .catch(() => {
      /* 报错已由请求层统一提示 */
    })
}

function vistedApiEvent(params: Record<string, unknown>) {
  pageSize.value = 10
  pageNum.value = 1
  sortName.value = null
  sortOrder.value = null
  commonParams.value = copyObj(params)
  initApiEvent(commonParams.value)
}

function sortChange(e: { prop?: string; order?: string | null }) {
  if (e.order == 'ascending') {
    sortName.value = e.prop || null
    sortOrder.value = 'asc'
  } else if (e.order == 'descending') {
    sortName.value = e.prop || null
    sortOrder.value = 'desc'
  } else {
    sortName.value = null
    sortOrder.value = null
  }
  initApiEvent(commonParams.value)
}

function handleSizeChange(val: number) {
  pageNum.value = 1
  pageSize.value = val
  initApiEvent(commonParams.value)
}

function handleCurrentChange(val: number) {
  pageNum.value = val
  initApiEvent(commonParams.value)
}

defineExpose({ vistedApiEvent })
</script>

<template>
  <el-dialog v-model="dialogTableVisible" title="访问页面分析" width="80%">
    <el-table :data="gridData" border class="public-radius" @sort-change="sortChange">
      <el-table-column label="序号" type="index" width="80" align="center">
        <template #default="scope">{{ getIndex(scope.$index) }}</template>
      </el-table-column>
      <el-table-column label="页面URL" width="400" show-overflow-tooltip>
        <template #default="scope">
          {{ scope.row.title }}<br />
          {{ scope.row.uri }}
        </template>
      </el-table-column>
      <el-table-column label="流量基础指标">
        <el-table-column prop="pv" label="浏览量" sortable="custom" />
        <el-table-column prop="uv" label="访客数" sortable="custom" />
        <el-table-column prop="ipCount" label="IP数" sortable="custom" />
      </el-table-column>
      <el-table-column label="流量质量指标">
        <el-table-column prop="entryCount" label="入口页次数" sortable="custom" />
        <el-table-column prop="downPvCount" label="贡献下游浏览量" sortable="custom" />
        <el-table-column prop="exitCount" label="退出页次数" sortable="custom" />
        <el-table-column prop="avgVisitTime" label="平均访问时长" sortable="custom">
          <template #default="scope">
            {{ formatTime(Math.floor(Number(scope.row.avgVisitTime || 0))) }}
          </template>
        </el-table-column>
        <el-table-column prop="exitRate" label="退出率" sortable="custom">
          <template #default="scope">{{ percentage(scope.row.exitRate) }}</template>
        </el-table-column>
      </el-table-column>
    </el-table>
    <div class="block">
      <el-pagination
        v-model:current-page="pageNum"
        next-text="下一页"
        :page-sizes="[10, 20, 30, 40]"
        :page-size="pageSize"
        layout="total, sizes, prev, pager, next, jumper"
        :total="total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </el-dialog>
</template>
