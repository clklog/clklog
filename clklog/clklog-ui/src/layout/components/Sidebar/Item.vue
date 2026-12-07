<script setup lang="ts">
defineProps<{
  icon?: string
  title?: string
}>()
</script>

<template>
  <i v-if="icon && icon.includes('el-icon')" :class="[icon, 'sub-el-icon']" />
  <svg-icon v-else-if="icon" :icon-class="icon" />
  <span v-if="title">{{ title }}</span>
</template>

<style scoped>
.sub-el-icon {
  color: currentColor;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 具体宽高由 sidebar.scss 统一成 22px，这里只保证不是行内元素（否则 width/height 不生效） */
  width: 1em;
  height: 1em;
  font-size: 22px;
  flex-shrink: 0;
}
</style>
