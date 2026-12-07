<script setup lang="ts">
/** 站外搜索词分析 */
import { computed, ref, watch } from 'vue'
import { FilterBar } from '@/layout/components'
import searchAnalysis from './components/siteout.vue'
import { copyObj } from '@/utils/copy'
import { useTrackingStore } from '@/stores/tracking'

const trackingStore = useTrackingStore()

const loadingRefresh = ref(false)
// v2 的初值是空字符串 ""，Object.assign({projectName}, "") 的结果与传 {} 相同
const filterBarParams = ref<Record<string, unknown>>({})

const searchAnalysisRef = ref<{
  updatePagination: (pageNum: number, pageSize?: number | null) => void
  initTableList: (row: Record<string, unknown>) => void
} | null>(null)

const projectName = computed(() => trackingStore.projectName)
const commonParams = computed<Record<string, unknown>>(() =>
  Object.assign({ projectName: projectName.value }, filterBarParams.value),
)

watch(commonParams, (newval) => {
  // 筛选变化时重置到第 1 页并取数一次即可。
  // 勿再调 updatePagination：其内部也会 initTableList，且此时子组件 commonParams 尚未更新，
  // 会先发出缺 projectName 的无效请求，再发一次正确请求。
  searchAnalysisRef.value?.initTableList(Object.assign({}, newval, { pageNum: 1 }))
})

function setFilterBarParams(val: Record<string, unknown>) {
  filterBarParams.value = copyObj(val)
}
</script>

<template>
  <div>
    <FilterBar @set-filter-bar-params="setFilterBarParams" />
    <div v-loading="loadingRefresh" class="public-block">
      <searchAnalysis ref="searchAnalysisRef" />
    </div>
  </div>
</template>

<style lang="scss" scoped></style>
