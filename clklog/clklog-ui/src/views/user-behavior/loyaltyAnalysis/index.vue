<script setup lang="ts">
/** 用户忠诚度分析 */
import { computed, ref, watch } from 'vue'
import { FilterBar } from '@/layout/components'
import { getUserVisitApi, getUserVisitTimeApi, getUserPvApi } from '@/api/trackingapi/uservisit'
import visitNum from './components/visitNum.vue'
import visitPage from './components/visitPage.vue'
import visitTime from './components/visitTime.vue'
import type { LoyaltyRow } from './components/summary'
import { copyObj } from '@/utils/copy'
import { useTrackingStore } from '@/stores/tracking'
import { useLatestOnly } from '@/composables/useLatestOnly'

const trackingStore = useTrackingStore()
// 三个取数函数各一套「只认最新一次」
const visitLatest = useLatestOnly()
const visitTimeLatest = useLatestOnly()
const pvLatest = useLatestOnly()

const loadingRefresh = ref(false)
const filterBarParams = ref<Record<string, unknown>>({})

const visitPageRef = ref<{ getVisitPage: (val: LoyaltyRow[]) => void } | null>(null)
const visitTimeRef = ref<{ getVisitTime: (val: LoyaltyRow[]) => void } | null>(null)
const visitNumRef = ref<{ getVisitNum: (val: LoyaltyRow[]) => void } | null>(null)

const projectName = computed(() => trackingStore.projectName)
const commonParams = computed<Record<string, unknown>>(() =>
  Object.assign({ projectName: projectName.value }, filterBarParams.value),
)

function getUserVisit() {
  const token = visitLatest.next()
  loadingRefresh.value = true
  getUserVisitApi(commonParams.value)
    .then((res) => {
      if (!visitLatest.isLatest(token)) return
      if (res?.code == 200) {
        loadingRefresh.value = false
        visitNumRef.value?.getVisitNum((res.data as LoyaltyRow[] | null) || [])
      }
    })
    .catch(() => {
      if (!visitLatest.isLatest(token)) return
      loadingRefresh.value = false
    })
}

function getUserVisitTime() {
  const token = visitTimeLatest.next()
  loadingRefresh.value = true
  getUserVisitTimeApi(commonParams.value)
    .then((res) => {
      if (!visitTimeLatest.isLatest(token)) return
      if (res?.code == 200) {
        loadingRefresh.value = false
        visitTimeRef.value?.getVisitTime((res.data as LoyaltyRow[] | null) || [])
      }
    })
    .catch(() => {
      if (!visitTimeLatest.isLatest(token)) return
      loadingRefresh.value = false
    })
}

function getUserPv() {
  const token = pvLatest.next()
  loadingRefresh.value = true
  getUserPvApi(commonParams.value)
    .then((res) => {
      if (!pvLatest.isLatest(token)) return
      if (res?.code == 200) {
        loadingRefresh.value = false
        visitPageRef.value?.getVisitPage((res.data as LoyaltyRow[] | null) || [])
      }
    })
    .catch(() => {
      if (!pvLatest.isLatest(token)) return
      loadingRefresh.value = false
    })
}

function setFilterBarParams(val: Record<string, unknown>) {
  filterBarParams.value = copyObj(val)
}

watch(commonParams, () => {
  getUserVisit()
  getUserVisitTime()
  getUserPv()
})
</script>

<template>
  <div>
    <FilterBar @set-filter-bar-params="setFilterBarParams" />
    <div class="userLoyalty public-hoverItem">
      <div class="public-firstHead loyaltyTitle">忠诚度分析</div>
      <visitNum ref="visitNumRef" v-loading="loadingRefresh" />
      <visitPage ref="visitPageRef" v-loading="loadingRefresh" />
      <visitTime ref="visitTimeRef" v-loading="loadingRefresh" />
    </div>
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

.colItem {
  margin-top: 20px;
}

.userLoyalty {
  min-height: 1109px;
  margin: 20px;
  background: #fff;
  padding: 18px 0 30px 16px;
  border-radius: 6px !important;
}

:deep(.bar_chart) {
  min-height: 337px;
  background: #fff;
}

:deep(.setSpace) {
  margin-top: 15px;
}
</style>
