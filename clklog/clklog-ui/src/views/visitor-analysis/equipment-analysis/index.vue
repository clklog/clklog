<script setup lang="ts">
/**
 * 设备分析（v2 views/visitor-analysis/equipment-analysis/index.vue）。
 * v2 的 components/index.js 只是把两个子组件再导出一遍，v3 直接 import 具体文件，不再建这个文件。
 */
import { computed, ref, watch } from 'vue'
import { FilterBar } from '@/layout/components'
import { getDeviceDetailApi } from '@/api/trackingapi/device'
import { copyObj } from '@/utils/copy'
import { useLatestOnly } from '@/composables/useLatestOnly'
import { useTrackingStore } from '@/stores/tracking'
import NetWorkType from './components/netWorkType.vue'

interface DeviceRow {
  device?: string
  [key: string]: unknown
}

interface DevicePayload {
  rows?: DeviceRow[]
  total?: number
}

const trackingStore = useTrackingStore()

const equipmentTableRef = ref<{
  currentPage: number
  initCurrentPage: () => void
  equipmentTableEvent: (
    val: DevicePayload,
    params: Record<string, unknown>,
    pageNum: number,
  ) => void
  PagingEvent: (res: DevicePayload) => void
} | null>(null)

const { next: nextPaging, isLatest: isLatestPaging } = useLatestOnly()
const { next: nextDetail, isLatest: isLatestDetail } = useLatestOnly()

const loadingRefresh = ref(false)
const filterBarParams = ref<Record<string, unknown>>({})
const pageNum = ref(1)
const pageSize = ref(10)
const sortName = ref<string | null>(null)
const sortOrder = ref<string | null>(null)

const commonParams = computed(() => ({
  projectName: trackingStore.projectName,
  ...filterBarParams.value,
}))

function setFilterBarParams(val: Record<string, unknown>) {
  filterBarParams.value = copyObj(val)
}

function getDeviceDetail(val?: Record<string, unknown>) {
  pageNum.value = 1
  const nextValue = copyObj(commonParams.value) as Record<string, unknown>
  loadingRefresh.value = true
  if (val) {
    // 分页事件
    nextValue.pageNum = val.page
    nextValue.pageSize = val.size
    pageNum.value = Number(val.page)
    pageSize.value = Number(val.size)
    nextValue.sortName = val.sortName
    nextValue.sortOrder = val.sortOrder
    sortName.value = (val.sortName as string | null) ?? null
    sortOrder.value = (val.sortOrder as string | null) ?? null

    const token = nextPaging()
    getDeviceDetailApi(nextValue)
      .then((res) => {
        if (!isLatestPaging(token)) return
        if (res?.code != 200) return
        loadingRefresh.value = false
        equipmentTableRef.value?.PagingEvent((res.data as DevicePayload) || {})
      })
      .catch(() => {
        if (!isLatestPaging(token)) return
        loadingRefresh.value = false
      })
  } else {
    nextValue.sortName = sortName.value
    nextValue.sortOrder = sortOrder.value
    nextValue.pageNum = pageNum.value
    nextValue.pageSize = pageSize.value

    const token = nextDetail()
    getDeviceDetailApi(nextValue)
      .then((res) => {
        if (!isLatestDetail(token)) return
        if (res?.code != 200) return
        loadingRefresh.value = false
        equipmentTableRef.value?.equipmentTableEvent(
          (res.data as DevicePayload) || {},
          commonParams.value,
          Number(nextValue.pageNum),
        )
      })
      .catch(() => {
        if (!isLatestDetail(token)) return
        loadingRefresh.value = false
      })
  }
}

function currentPage(val: Record<string, unknown>) {
  getDeviceDetail(val)
}

watch(commonParams, () => {
  pageNum.value = 1
  if (equipmentTableRef.value) {
    equipmentTableRef.value.currentPage = 1
    equipmentTableRef.value.initCurrentPage()
  }
  getDeviceDetail()
})
</script>

<template>
  <div>
    <FilterBar @set-filter-bar-params="setFilterBarParams" />
    <NetWorkType
      v-loading="loadingRefresh"
      ref="equipmentTableRef"
      @current-page="currentPage"
    />
  </div>
</template>

<style lang="scss" scoped>
:deep(.el-tabs__header) {
  background-color: #f9fafd;
  margin: 0 0;
  border-radius: 6px 6px 0 0;
}

:deep(.el-tabs__item.is-active) {
  background-color: #fff;
  border-radius: 6px 0 0 0;
}

:deep(.el-tabs__nav-wrap::after) {
  background-color: #fff;
}

:deep(.el-tabs__item) {
  padding: 0 0;
  width: 130px;
  height: 65px;
  line-height: 65px;
  text-align: center;
  font-size: 15px;
  font-weight: bold;
  color: #4d4d4d;
}

.userLoyalty {
  min-height: 1109px;
  margin: 20px;
  background: #fff;
  border-radius: 6px !important;
}
</style>
