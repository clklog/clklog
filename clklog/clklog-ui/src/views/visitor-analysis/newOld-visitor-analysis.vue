<script setup lang="ts">
/** 新老访客：流量概览 + 对比表，对应 clklog-v2 newOld-visitor-analysis.vue */
import { computed, ref, watch } from 'vue'
import originView from '@/components/origin-view/index.vue'
import { FilterBar } from '@/layout/components'
import { copyObj } from '@/utils/copy'
import { useLatestOnly } from '@/composables/useLatestOnly'
import { useTrackingStore } from '@/stores/tracking'
import { getVisitorDetailApi, getVisitorTotalApi } from '@/api/trackingapi/visitor'
import newOldAnalysis from './chart-component/newOld-visitor-analysisTable.vue'

interface VisitorRow {
  visitorType?: string
  [key: string]: unknown
}

const trackingStore = useTrackingStore()
const { next: nextTotal, isLatest: isLatestTotal } = useLatestOnly()
const { next: nextDetail, isLatest: isLatestDetail } = useLatestOnly()

const originViewRef = ref<{ originEvent: (val: unknown) => void } | null>(null)
const newOldAnalysisRef = ref<{ getVisitorDetail: (val: VisitorRow[]) => void } | null>(null)
const filterBarParams = ref<Record<string, unknown> | null>(null)

const commonParams = computed(() => ({
  projectName: trackingStore.projectName,
  ...(filterBarParams.value || {}),
}))

function setFilterBarParams(val: Record<string, unknown>) {
  filterBarParams.value = copyObj(val)
}

function getVisitorTotal() {
  const token = nextTotal()
  getVisitorTotalApi(commonParams.value)
    .then((res) => {
      if (!isLatestTotal(token)) return
      if (res?.code != 200) return
      originViewRef.value?.originEvent(res.data)
    })
    .catch(() => {
      /* 报错已由请求层统一提示 */
    })
}

function getVisitorDetail() {
  const token = nextDetail()
  getVisitorDetailApi(commonParams.value)
    .then((res) => {
      if (!isLatestDetail(token)) return
      if (res?.code != 200) return
      newOldAnalysisRef.value?.getVisitorDetail((res.data as VisitorRow[]) || [])
    })
    .catch(() => {
      /* 报错已由请求层统一提示 */
    })
}

watch(commonParams, () => {
  getVisitorTotal()
  getVisitorDetail()
})
</script>

<template>
  <div>
    <FilterBar @set-filter-bar-params="setFilterBarParams" />
    <div class="Overview public-hoverItem">
      <div class="public-firstHead">流量概览</div>
      <div class="bid-list-page">
        <originView ref="originViewRef" byVisit />
      </div>
    </div>
    <newOldAnalysis ref="newOldAnalysisRef" />
  </div>
</template>

<style lang="scss" scoped>
.Overview {
  margin: 20px;
  min-height: 118px;
  background-color: #fff;
}
</style>
