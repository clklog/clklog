<script setup lang="ts">
/** 新老访客对比表。数据由父组件 getVisitorDetailApi 取回后传入。 */
import { ref } from 'vue'
import flowPoint from '@/components/flowPoint/index.vue'
import { averageRules, percentage } from '@/utils/percent'
import { formatTime } from '@/utils/format'

interface VisitorRow {
  visitorType?: string
  pv?: number
  pvRate?: number
  uv?: number
  uvRate?: number
  ipCount?: number
  bounceRate?: number
  visitCount?: number
  avgVisitTime?: number
  avgPv?: number
  newUvRate?: number
}

const visitorDetailData = ref<VisitorRow[]>([])
const pv = ref(false)
const visitCount = ref(false)
const newUv = ref(false)
const uv = ref(false)
const ipCount = ref(false)
const avgPv = ref(false)
const avgVisitTime = ref(false)
const bounceRate = ref(false)
const pvRate = ref(false)
const uvRate = ref(false)
const newUvRate = ref(false)

function getVisitorDetail(val: VisitorRow[]) {
  visitorDetailData.value = Array.isArray(val) ? [...val].reverse() : []
}

function flowPointEvent(val: string[]) {
  if (!val.length) return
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
  uvRate.value = val.includes('uvRate')
}

defineExpose({ getVisitorDetail })
</script>

<template>
  <div class="chartsIcon public-hoverItem">
    <div class="public-firstHead">新老访客分析</div>
    <flowPoint byNewOldVisit @flow-point="flowPointEvent" />
    <div class="public-Table-minHeight">
      <el-table
        class="public-radius"
        :header-cell-style="{ textAlign: 'center', background: '#f7fafe ' }"
        :cell-style="{ textAlign: 'center' }"
        :data="visitorDetailData"
        border
        style="width: 100%"
      >
        <el-table-column type="index" label="序号" width="80" />
        <el-table-column prop="visitorType" label="访客类型" width="150" />
        <el-table-column label="流量基础指标">
          <el-table-column v-if="pv" prop="pv" label="浏览量" sortable />
          <el-table-column
            v-if="pvRate"
            prop="pvRate"
            label="浏览量占比"
            sortable
            :sort-method="(a: VisitorRow, b: VisitorRow) => Number(a.pvRate) - Number(b.pvRate)"
          >
            <template #default="scope">{{ percentage(scope.row.pvRate) }}</template>
          </el-table-column>
          <el-table-column v-if="visitCount" prop="visitCount" label="访问次数" sortable />
          <el-table-column v-if="uv" prop="uv" label="访客数" sortable />
          <el-table-column
            v-if="uvRate"
            prop="uvRate"
            label="访客数占比"
            sortable
            :sort-method="(a: VisitorRow, b: VisitorRow) => Number(a.uvRate) - Number(b.uvRate)"
          >
            <template #default="scope">{{ percentage(scope.row.uvRate) }}</template>
          </el-table-column>
          <el-table-column v-if="ipCount" prop="ipCount" label="IP数" sortable />
        </el-table-column>
        <el-table-column label="流量质量指标">
          <el-table-column
            v-if="bounceRate"
            prop="bounceRate"
            label="跳出率"
            sortable
            :sort-method="(a: VisitorRow, b: VisitorRow) => Number(a.bounceRate) - Number(b.bounceRate)"
          >
            <template #default="scope">{{ percentage(scope.row.bounceRate) }}</template>
          </el-table-column>
          <el-table-column v-if="avgVisitTime" prop="avgVisitTime" label="平均访问时长" sortable>
            <template #default="scope">
              {{ formatTime(Math.floor(Number(scope.row.avgVisitTime || 0))) }}
            </template>
          </el-table-column>
          <el-table-column v-if="avgPv" prop="avgPv" label="平均访问页数" sortable>
            <template #default="scope">{{ averageRules(scope.row.avgPv) }}</template>
          </el-table-column>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chartsIcon {
  box-sizing: border-box;
  margin: 20px;
  min-height: 461px;
  background: #fff;
  border-radius: 6px;
  padding: 22px;
}
</style>
