<script setup lang="ts">
/** 地域分析，对应 clklog-v2：getAreaDetailTotal / getArea / getAreaDetailList */
import { computed, ref, watch } from 'vue'
import { copyObj } from '@/utils/copy'
import { FilterBar } from '@/layout/components'
import originView from '@/components/origin-view/index.vue'
import { useLatestOnly } from '@/composables/useLatestOnly'
import { useTrackingStore } from '@/stores/tracking'
import regionalShow from './chart-component/regional-analysis-show.vue'
import regionalTable from './chart-component/regional-analysis-table.vue'
import { getAreaApi, getAreaDetailListApi, getAreaDetailTotalApi } from '@/api/trackingapi/area'

interface AreaRow {
  province?: string
  visitCount?: number
  [key: string]: unknown
}

interface TableListPayload {
  rows?: unknown[]
  total?: number
}

const trackingStore = useTrackingStore()
const { next: nextTotal, isLatest: isLatestTotal } = useLatestOnly()
const { next: nextList, isLatest: isLatestList } = useLatestOnly()
const { next: nextMap, isLatest: isLatestMap } = useLatestOnly()

const originViewRef = ref<{ originEvent: (val: unknown) => void } | null>(null)
const regionalShowRef = ref<{
  getAreaProvince: (val: AreaRow[], params?: Record<string, unknown>) => void
} | null>(null)
const regionalTableRef = ref<{
  initCurrentPage: () => void
  getDetailList: (res: TableListPayload, flag: number | null, map: string) => void
} | null>(null)

const loadingRefresh = ref(false)
const loadingSecond = ref(false)
const filterBarParams = ref<Record<string, unknown>>({})
const pageNum = ref(1)
const pageSize = ref(10)
const sortName = ref<string | null>(null)
const sortOrder = ref<string | null>(null)

const commonParams = computed<Record<string, unknown>>(() => ({
  projectName: trackingStore.projectName,
  ...filterBarParams.value,
}))

function setFilterBarParams(val: Record<string, unknown>) {
  filterBarParams.value = copyObj(val)
}

function getAreaDetailTotal() {
  loadingRefresh.value = true
  const token = nextTotal()
  getAreaDetailTotalApi(commonParams.value)
    .then((res) => {
      if (!isLatestTotal(token)) return
      loadingRefresh.value = false
      if (res?.code != 200) return
      originViewRef.value?.originEvent(res.data)
    })
    .catch(() => {
      if (!isLatestTotal(token)) return
      loadingRefresh.value = false
    })
}

function getArea() {
  const token = nextMap()
  getAreaApi(commonParams.value)
    .then((res) => {
      if (!isLatestMap(token)) return
      if (res?.code != 200) return
      regionalShowRef.value?.getAreaProvince((res.data as AreaRow[]) || [], commonParams.value)
    })
    .catch(() => {
      /* 报错已由请求层统一提示 */
    })
}

function getAreaProvinceList(val?: Record<string, unknown>) {
  const nextValue = copyObj(commonParams.value) as Record<string, unknown>
  pageNum.value = 1
  if (val) {
    nextValue.pageNum = val.page
    nextValue.pageSize = val.size
    nextValue.sortName = val.sortName
    nextValue.sortOrder = val.sortOrder
    sortName.value = (val.sortName as string | null) ?? null
    sortOrder.value = (val.sortOrder as string | null) ?? null
    pageNum.value = Number(val.page)
    pageSize.value = Number(val.size)
  } else {
    nextValue.sortName = sortName.value
    nextValue.sortOrder = sortOrder.value
    nextValue.pageNum = pageNum.value
    nextValue.pageSize = pageSize.value
    regionalTableRef.value?.initCurrentPage()
  }
  loadingSecond.value = true
  const token = nextList()
  getAreaDetailListApi(nextValue)
    .then((res) => {
      if (!isLatestList(token)) return
      loadingSecond.value = false
      if (res?.code != 200) return
      regionalTableRef.value?.getDetailList((res.data as TableListPayload) || {}, null, 'province')
    })
    .catch(() => {
      if (!isLatestList(token)) return
      loadingSecond.value = false
    })
}

function currentPage(val?: Record<string, unknown>) {
  getAreaProvinceList(val)
}

watch(commonParams, () => {
  getAreaDetailTotal()
  getAreaProvinceList()
  getArea()
})
</script>

<template>
  <div>
    <FilterBar @set-filter-bar-params="setFilterBarParams" />
    <div class="public-block">
      <div v-loading="loadingRefresh" class="Overview public-hoverItem">
        <div class="public-firstHead">流量概览</div>
        <originView ref="originViewRef" byAreaAnaly />
      </div>
      <regionalShow ref="regionalShowRef" />
      <regionalTable v-loading="loadingSecond" ref="regionalTableRef" @current-page="currentPage" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.Overview {
  box-sizing: border-box;
  margin-bottom: 20px;
  min-height: 118px;
  background-color: #fff;
}
</style>
