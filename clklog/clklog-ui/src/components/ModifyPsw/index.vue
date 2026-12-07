<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage } from 'element-plus'
import { modifyPassword } from '@/api/user'
import { bus } from '@/utils/event-bus'

const dialogVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()

const modifyPswForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
})

const validateNewPassword = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (!value) {
    callback(new Error('请输入新密码'))
  } else if (value === modifyPswForm.oldPassword) {
    callback(new Error('新密码不能与原密码相同'))
  } else {
    if (modifyPswForm.confirmPassword) {
      void formRef.value?.validateField('confirmPassword')
    }
    callback()
  }
}

const validateConfirmPassword = (_rule: unknown, value: string, callback: (error?: Error) => void) => {
  if (!value) {
    callback(new Error('请再次输入新密码'))
  } else if (value !== modifyPswForm.newPassword) {
    callback(new Error('两次密码不一致'))
  } else {
    callback()
  }
}

const rules: FormRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [{ required: true, trigger: 'blur', validator: validateNewPassword }],
  confirmPassword: [{ required: true, trigger: 'blur', validator: validateConfirmPassword }],
}

function resetForm() {
  modifyPswForm.oldPassword = ''
  modifyPswForm.newPassword = ''
  modifyPswForm.confirmPassword = ''
  nextTick(() => formRef.value?.clearValidate())
}

watch(dialogVisible, (val) => {
  if (val) resetForm()
})

function open() {
  dialogVisible.value = true
}

function modifyPsw() {
  void formRef.value?.validate((valid) => {
    if (!valid) return
    submitting.value = true
    modifyPassword({
      oldPassword: modifyPswForm.oldPassword,
      newPassword: modifyPswForm.newPassword,
    })
      .then((res) => {
        if (res.code === 200) {
          ElMessage.success('修改密码成功')
          dialogVisible.value = false
        } else {
          ElMessage.error(res.msg || res.message || '修改失败')
        }
      })
      .catch((e) => {
        const msg = e instanceof Error ? e.message : ''
        if (msg && /公钥|加密|验证码标识/.test(msg)) {
          ElMessage.error(msg)
        }
      })
      .finally(() => {
        submitting.value = false
      })
  })
}

onMounted(() => {
  bus.on('$modifyPsw', open)
})

onUnmounted(() => {
  bus.off('$modifyPsw', open)
})
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    title="修改密码"
    width="800px"
    top="20vh"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    class="custom_warry"
  >
    <div class="public-hoverItem" style="padding: 25px; font-size: 20px; background-color: #fff">
      <el-form
        ref="formRef"
        class="dialog-form"
        :model="modifyPswForm"
        :rules="rules"
        label-width="100px"
        size="small"
        style="min-height: 330px"
        autocomplete="off"
      >
        <el-form-item label="原密码" prop="oldPassword">
          <el-input
            v-model="modifyPswForm.oldPassword"
            type="password"
            autocomplete="off"
            clearable
            placeholder="请输入原密码"
          />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="modifyPswForm.newPassword"
            type="password"
            autocomplete="off"
            clearable
            placeholder="请输入新密码"
          />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="modifyPswForm.confirmPassword"
            type="password"
            autocomplete="off"
            clearable
            placeholder="请再次输入新密码"
          />
        </el-form-item>
      </el-form>
      <div class="dialog-footer" style="margin-top: 20px; display: flex; justify-content: flex-end">
        <el-button class="zc_btn" :loading="submitting" @click="modifyPsw">确 定</el-button>
        <el-button class="zc_btn_default" @click="dialogVisible = false">取 消</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<style lang="scss" scoped>
:deep(.el-form-item__label) {
  text-align: left;
  justify-content: flex-start;
  color: #606266;
  font-weight: 700;
}

:deep(.el-form-item__error) {
  white-space: normal;
  line-height: 1.4;
}
</style>

<!--
  el-dialog 会 teleport 到 body，组件 scoped 的 :deep 选不中外壳。
  class="custom_warry" 落在 .el-dialog 上，这里用全局选择器对齐 v2：
  标题栏 #fbfcfe，内容区 #eef4fd，白卡片由内部 .public-hoverItem 承担。
-->
<style lang="scss">
.custom_warry.el-dialog {
  --el-dialog-bg-color: #eef4fd;
  --el-dialog-padding-primary: 0px;
  padding: 0;
  background: #eef4fd;
  border-radius: 6px;
  overflow: hidden;

  .el-dialog__header {
    margin: 0;
    padding: 0 40px 0 16px !important;
    height: 44px;
    display: flex;
    align-items: center;
    background: #fbfcfe;
    border-bottom: 0;
    border-radius: 6px 6px 0 0;
  }

  .el-dialog__title {
    margin: 0;
    font-size: 15px;
    line-height: 44px;
    color: #4d4d4d;
    font-weight: bold;
  }

  .el-dialog__headerbtn {
    top: 0;
    right: 0;
    width: 44px;
    height: 44px;
  }

  .el-dialog__body {
    padding: 20px !important;
    background-color: #eef4fd;
    color: #606266;
  }
}
</style>
