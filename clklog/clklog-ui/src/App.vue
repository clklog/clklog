<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterView } from 'vue-router'
import ModifyPsw from '@/components/ModifyPsw/index.vue'
import ClklogLetter from '@/components/ClklogLetter/index.vue'
import DialogPage from '@/views/sys-manage/component/dialog.vue'
import { profileApi } from '@/api/trackingapi/subscribe'
import { bus } from '@/utils/event-bus'
// favicon 由 index.html 的 <link rel="icon"> 指定，不再在运行时重复插入

// 演示环境拦截弹窗：权限管理、元数据管理等页面在受限操作时 bus.emit('$demo_event')，
// 由这里统一弹「演示环境不能执行相关操作」（对齐 v2 App.vue 的 $demo_event 监听）
const dialogPage = ref<{ dialogEvent: () => void } | null>(null)

function handleDemoEvent() {
  dialogPage.value?.dialogEvent()
}

function initClklog() {
  void profileApi().then((res) => {
    if (res.code == 200) {
      window.setTimeout(() => {
        bus.emit('$letter', res.data as unknown)
      }, 500)
    }
  })
}

onMounted(() => {
  bus.on('$demo_event', handleDemoEvent)
  bus.on('$subscription', initClklog)
})

onBeforeUnmount(() => {
  bus.off('$demo_event', handleDemoEvent)
  bus.off('$subscription', initClklog)
})
</script>

<template>
  <RouterView />
  <ClklogLetter />
  <DialogPage ref="dialogPage" />
  <ModifyPsw />
</template>

<style lang="scss">
.el-message-box__btns {
  display: flex;
  flex-direction: row-reverse;
}

.custom-cancel-button {
  margin-left: 10px;
}

.el-message-box__btns button:nth-child(2) {
  margin-right: 10px;
}

/*
 * 全局滚动条统一 3px 细长、半透明滑块、透明轨道。
 *
 * 不要给 * 写 scrollbar-width：Chromium 一旦走标准 scrollbar-width，
 * 会忽略 ::-webkit-scrollbar，Windows 上又变回较粗的系统条。
 * Firefox 不支持 ::-webkit-scrollbar，用 @supports 单独兜底。
 */
::-webkit-scrollbar {
  width: 3px;
  height: 3px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background-color: rgba(144, 147, 153, 0.35);
  border-radius: 2px;
}

::-webkit-scrollbar-thumb:hover {
  background-color: rgba(144, 147, 153, 0.55);
}

::-webkit-scrollbar-corner {
  background: transparent;
}

@supports not selector(::-webkit-scrollbar) {
  * {
    scrollbar-width: thin;
    scrollbar-color: rgba(144, 147, 153, 0.5) transparent;
  }
}

.el-dialog__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 25px;
  color: #4d4d4d;
}

/* EP 自带 scrollbar：藏原生条，自定义条也统一成 3px */
.el-scrollbar__wrap--hidden-default {
  scrollbar-width: none !important;
}
.el-scrollbar__wrap--hidden-default::-webkit-scrollbar {
  display: none !important;
}

.el-scrollbar__wrap {
  overflow: auto;
}

.el-scrollbar__bar.is-vertical {
  width: 3px !important;
}
.el-scrollbar__bar.is-horizontal {
  height: 3px !important;
}

#nprogress .bar {
  background: #2c7be5;
}

#nprogress .peg {
  box-shadow:
    0 0 10px #2c7be5,
    0 0 5px #2c7be5;
}
</style>
