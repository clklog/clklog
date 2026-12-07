<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import { Hide, View } from '@element-plus/icons-vue'
import Cookies from 'js-cookie'
import { login } from '@/api/user'
import { getAppMyList } from '@/api/sysmanage/appmanage'
import { useAppStore } from '@/stores/app'
import { usePermissionStore } from '@/stores/permission'
import { useTrackingStore } from '@/stores/tracking'
import { useUserStore } from '@/stores/user'
import { useResizeHandler } from '@/layout/mixin/ResizeHandler'
import { setLocalStorage } from '@/utils/localStorage'
import qrcodeSrc from '@/assets/images/qrcode.png'

useResizeHandler()

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const trackingStore = useTrackingStore()
const permissionStore = usePermissionStore()

const loginFormRef = ref<FormInstance>()
const usernameRef = ref()
const passwordRef = ref()
const loading = ref(false)
const dialogVisible = ref(false)
const passwordType = ref<'password' | 'text'>('password')
const capsTooltip = ref(false)
const loginBgSrc = './image/loginBg.png'
const logoSrc = './image/logo.png'
const showLoginBg = ref(true)
const showLogo = ref(true)
const isDemoEnv = window.globalConfig.is_clklog_demo_environment || false
const device = computed(() => appStore.device)

const loginForm = reactive({
  username: '',
  password: '',
})

const loginRules: FormRules = {
  username: [{ required: true, trigger: 'blur', message: '请输入账号' }],
  password: [
    { required: true, trigger: 'blur', message: '请输入密码' },
    { min: 6, trigger: 'blur', message: '密码不能少于6位' },
  ],
}

const redirect = computed(() => (route.query.redirect as string) || '')
const otherQuery = computed(() => {
  const rest: Record<string, unknown> = { ...route.query }
  delete rest.redirect
  return rest as Record<string, string>
})

function checkLoginEvent() {
  dialogVisible.value = true
}

function checkCapslock(e: KeyboardEvent) {
  const { key } = e
  capsTooltip.value = !!(key && key.length === 1 && key >= 'A' && key <= 'Z')
}

function showPwd() {
  passwordType.value = passwordType.value === 'password' ? 'text' : 'password'
  nextTick(() => passwordRef.value?.focus())
}

async function handleLogin() {
  const valid = await loginFormRef.value?.validate().catch(() => false)
  if (!valid) return
  loading.value = true
  try {
    // 删减版登录只提交账号和明文密码，不走验证码和菜单接口
    const response = await login({
      username: loginForm.username.trim(),
      password: loginForm.password,
    })
    if (response.code != 200) {
      ElMessage.error(response.message || response.msg || '登录失败')
      return
    }
    Cookies.set('userInfo', JSON.stringify({ username: loginForm.username.trim() }))
    userStore.login(response)
    userStore.roles = ['admin']
    permissionStore.generateStaticRoutes()
    try {
      const appListResponse = await getAppMyList()
      if (appListResponse.code == 200) {
        const projectArray = appListResponse.data || []
        trackingStore.setProjectArray(projectArray)
        setLocalStorage('projectList', projectArray)
        const projectName = projectArray[0]?.projectName || ''
        if (projectName) trackingStore.setProject(projectName)
      }
    } catch {
      setLocalStorage('projectList', [])
    }
    await router.push({
      path: redirect.value || '/',
      query: otherQuery.value,
    })
  } catch (error) {
    console.error(error)
    ElMessage.error(error instanceof Error ? error.message : '登录失败')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  try {
    const userInfo = Cookies.get('userInfo') ? JSON.parse(Cookies.get('userInfo') || '') : ''
    if (userInfo) loginForm.username = userInfo.username
  } catch {
    // ignore
  }
  nextTick(() => {
    if (!loginForm.username) usernameRef.value?.focus()
    else passwordRef.value?.focus()
  })
})
</script>

<template>
  <div class="login-container" :class="{ mobile: device !== 'desktop' }">
    <div v-if="device == 'desktop'" class="login-banner">
      <img
        v-if="showLoginBg"
        :src="loginBgSrc"
        alt=""
        class="banner-img"
        @error="showLoginBg = false"
      />
    </div>
    <div class="login-panel">
      <el-form
        ref="loginFormRef"
        :model="loginForm"
        :rules="loginRules"
        class="login-form"
        :class="{ 'has-star': isDemoEnv }"
        autocomplete="on"
        label-position="left"
        @keyup.enter="handleLogin"
      >
        <div class="login-form-body">
          <div class="title-container">
            <img
              v-if="showLogo"
              class="logo_head"
              :src="logoSrc"
              alt="ClkLog"
              @error="showLogo = false"
            />
          </div>
          <div class="account-label-row">
            <span class="field-label">账号</span>
            <span
              v-if="isDemoEnv"
              class="get-experience-account"
              @click="checkLoginEvent"
            >
              {{ device == 'desktop' ? '没有账号？点击此处' : '获取体验账号' }}
            </span>
          </div>
          <el-form-item prop="username">
            <el-input
              ref="usernameRef"
              v-model="loginForm.username"
              placeholder="请输入账号"
              name="username"
            />
          </el-form-item>
          <div class="field-label">密码</div>
          <el-tooltip :visible="capsTooltip" content="Caps lock is On" placement="right">
            <el-form-item prop="password">
              <el-input
                ref="passwordRef"
                v-model="loginForm.password"
                :type="passwordType"
                placeholder="请输入密码"
                name="password"
                @blur="capsTooltip = false"
                @keyup="checkCapslock"
              >
                <template #suffix>
                  <el-icon class="pwd-icon" @click="showPwd">
                    <Hide v-if="passwordType === 'password'" />
                    <View v-else />
                  </el-icon>
                </template>
              </el-input>
            </el-form-item>
          </el-tooltip>
          <div v-if="!isDemoEnv">
            <el-button :loading="loading" type="primary" class="login-btn" @click="handleLogin">
              登录
            </el-button>
          </div>
          <div v-else class="demo-actions">
            <el-button :loading="loading" type="primary" class="half-btn" @click="handleLogin">
              登录
            </el-button>
            <el-button class="half-btn experience" @click="checkLoginEvent">获取体验账号</el-button>
          </div>
        </div>
        <div v-if="isDemoEnv" class="gitee-star-area">
          <div class="gitee-star-box">
            <div class="gitee-star-title">支持 ClkLog 开源社区</div>
            <p>如果 ClkLog 对您的项目有所帮助，欢迎在 Gitee 点亮 ⭐ Star 支持我们。</p>
            <a
              class="gitee-star-link"
              href="https://gitee.com/clklog/clklog"
              target="_blank"
              rel="noopener noreferrer"
            >
              👉 前往 Gitee Star ClkLog
            </a>
          </div>
        </div>
      </el-form>
    </div>
    <el-dialog v-model="dialogVisible" width="400px" align-center>
      <div class="qr-wrap">
        <div>微信扫描下方二维码</div>
        <div style="margin: 20px 0">关注公众号获取体验账号</div>
        <img :src="qrcodeSrc" alt="" style="width: 200px; height: 200px; object-fit: cover" />
        <el-button type="primary" style="width: 100px; height: 35px; margin-top: 40px" @click="dialogVisible = false">
          确定
        </el-button>
      </div>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.login-container {
  display: flex;
  height: 100vh;
  width: 100%;
  overflow: hidden;
  background: #fff;
}

.login-banner {
  width: 60vw;
  height: 100vh;
  background: linear-gradient(160deg, #dbeafe 0%, #f7faff 100%);
}

.banner-img {
  height: 100vh;
  width: 100%;
  object-fit: contain;
}

.login-panel {
  width: 40vw;
  background-color: #f7faff;
  height: 100%;
  display: flex;
  align-items: stretch;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
}

.mobile .login-panel {
  width: 100vw;
}

.login-form {
  position: relative;
  width: 80%;
  max-width: 500px;
  min-height: 100%;
  height: auto;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;

  &::before {
    content: '';
    flex: 1 1 0;
    min-height: 24px;
  }

  &:not(.has-star)::after {
    content: '';
    flex: 1 1 0;
    min-height: 24px;
  }
}

.login-form-body {
  flex-shrink: 0;
  width: 100%;
}

.account-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;

  .field-label {
    margin-bottom: 0;
  }
}

.get-experience-account {
  font-size: 12px;
  line-height: 21px;
  color: #2c7be5;
  cursor: pointer;
  user-select: none;

  &:hover {
    text-decoration: underline;
  }
}

.gitee-star-area {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  width: 100%;
  padding-top: 32px;
  padding-bottom: 40px;
  box-sizing: border-box;
}

.gitee-star-box {
  width: 100%;
  margin-top: auto;
  margin-bottom: auto;
  background: #eef5ff;
  border-radius: 6px;
  padding: 14px 16px;
  box-sizing: border-box;

  p {
    margin: 0 0 10px;
    font-size: 13px;
    line-height: 20px;
    color: #4d4d4d;
  }
}

.gitee-star-title {
  font-size: 14px;
  font-weight: 600;
  color: #2c7be5;
  line-height: 22px;
  margin-bottom: 10px;
}

.gitee-star-link {
  font-size: 13px;
  font-weight: 600;
  color: #2c7be5;
  text-decoration: none;
  line-height: 20px;

  &:hover {
    text-decoration: underline;
  }
}

.title-container {
  text-align: center;
  margin-bottom: 40px;
}

.logo_head {
  height: 80px;
  object-fit: contain;
}

.field-label {
  font-size: 14px;
  font-weight: 400;
  line-height: 21px;
  color: #4d4d4d;
  margin-bottom: 8px;
}

.pwd-icon {
  cursor: pointer;
}

.login-code-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 22px;
}

.code-item {
  width: calc(60% - 20px);
  margin-bottom: 0;
}

.login-code {
  width: 40%;
  height: 46px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid #ddeafb;
  border-radius: 6px;
}

.login-code-img {
  width: 100%;
  height: 100%;
}

.login-btn {
  width: 100%;
  height: 46px;
  margin-bottom: 30px;
}

.demo-actions {
  display: flex;
  justify-content: space-between;
}

.half-btn {
  width: calc(50% - 10px);
  height: 46px;
  margin: 0;
  font-size: 16px;
}

.demo-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}

.experience {
  background-color: #fd9843;
  color: #fff;
  border: none;

  &:hover,
  &:focus {
    background-color: #fd9843;
    color: #fff;
    border: none;
  }
}

.qr-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 15px;
  font-weight: 500;
}

:deep(.el-form-item) {
  margin-bottom: 25px;
}

:deep(.el-input__wrapper) {
  height: 46px;
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 0 0 1px #ddeafb inset;
}

:deep(.el-form-item.is-error .el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-danger) inset;
}

:deep(.el-form-item__error) {
  padding-top: 4px;
}
</style>
