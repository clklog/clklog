<script setup lang="ts">
/** 忠诚度分析 - 访问时长 */
import { onMounted, ref } from 'vue'
import type { EChartsOption } from 'echarts'
import { useChart } from '@/composables/useChart'
import type { LoyaltyRow } from './summary'

const { elRef: timeChartRef, init: initChart, setOption, resize } = useChart()

const xData = ref<string[]>([])
const yData = ref<number[]>([])
const myChartStyle = { width: '100%', height: '300px' }

function getVisitTime(val: LoyaltyRow[]) {
  xData.value = []
  yData.value = []
  val.map((item) => {
    if (item) {
      xData.value.push(item.key as string)
      yData.value.push(item.value as number)
    }
  })
  initEcharts()
}

function initEcharts() {
  // 多列柱状图
  const visitTimeData: EChartsOption = {
    xAxis: {
      data: xData.value,
      axisTick: {
        show: false,
        alignWithLabel: true,
      },
      axisLabel: {
        show: true,
        interval: 0,
        // rotate:45,
      },
    },

    dataZoom: [
      {
        type: 'inside',
        startValue: 0,
        endValue: 10,
        minValueSpan: 10,
        zoomOnMouseWheel: false, // 关闭滚轮缩放
        moveOnMouseWheel: true, // 开启滚轮平移
        moveOnMouseMove: true, // 鼠标移动能触发数据窗口平移
      },
    ],
    grid: {
      left: 36,
      right: 48,
      top: 32,
      bottom: 16,
      containLabel: true,
    },
    yAxis: {
      axisLine: { show: true },
      axisTick: { show: true },
      splitLine: { show: true },
    },
    series: [
      {
        type: 'bar',
        data: yData.value,
        barWidth: 30,
        name: '浏览量（PV）',
        label: {
          show: true,
          position: 'top',
        },
        itemStyle: {
          color: '#2c7be5',
        },
      },
    ],
  }

  setOption(visitTimeData, true)
  resize()
}

onMounted(() => {
  // mounted 时先渲染一帧空图，避免容器尺寸未就绪
  initChart()
  initEcharts()
})

defineExpose({ getVisitTime })
</script>

<template>
  <div class="bar_chart setSpace">
    <div class="public-visited-echarts">访问时长</div>
    <div ref="timeChartRef" :style="myChartStyle" />
  </div>
</template>

<style lang="scss" scoped>
.labelItem {
  .w156 {
    font-size: 15px;
    font-weight: 400;
    line-height: 16px;
    color: #4d4d4d;
  }

  .parentPosition {
    position: relative;

    .popImg {
      width: 11.44px;
      position: absolute;
      left: 12px;
      top: 2px;
      transform: translate(0, -50%);

      img {
        width: 11.44px;
      }
    }
  }
}

.userLoyalty {
  height: 1109px;
  margin: 15px;
  background-color: #fafafb;
  padding-top: 18px;
  padding-left: 16px;
  padding-bottom: 30px;

  span {
    font-size: 14px;
    font-weight: 500;
    line-height: 33px;
    color: #4d4d4d;
  }

  .bar_chart {
    min-height: 337px;
    background: #fff;

    span {
      font-size: 12px;
      line-height: 15px;
      color: #656d92;
    }
  }

  .setSpace {
    margin-top: 15px;
  }
}
</style>
