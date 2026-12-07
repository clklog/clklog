# clklog-ui

ClkLog 社区版前端项目。**v3.0.0 起基于 Vue 3 全新重写**（v1.4.1 及之前为 Vue 2 + vue-cli/webpack4）。

## 技术栈

- Vue `^3.5` + TypeScript 6 + Vite 8（构建工具由 webpack4 切换为 Vite）
- Element Plus（原 element-ui）+ @element-plus/icons-vue
- Pinia（状态管理，原 vuex）+ Vue Router
- ECharts 6
- ESLint 10 + Prettier + vue-tsc 类型检查

## 环境要求

- Node.js **`^22.18.0 || >=24.12.0`**（Vite 8 / Vue 3 工具链要求；v2 版的 Node 14 已不适用）
- npm `>= 10`

建议使用 [nvm](https://github.com/nvm-sh/nvm) 切换 Node 版本：

```bash
nvm install 22
nvm use 22
```

> ⚠️ 旧版构建所需的 `NODE_OPTIONS=--openssl-legacy-provider` 已**不再需要**（Vite 不依赖 OpenSSL 3 的旧算法），设置了也不会生效于 Vite。

## 功能

- 登录 / 注销
- 权限验证
  - 页面权限
  - 指令权限
  - 权限配置
  - 二步登录
- 多环境发布：dev / sit / stage / prod
- 全局功能
  - 动态侧边栏（支持多级路由嵌套）
  - 快捷导航（标签页）
  - 自适应收缩侧边栏
- Excel / PDF：导出、前端可视化
- 错误页面
  - 401
  - 404
  - 423：接口返回 `code=423` 表示当前账号无该项目的数据访问权限，前端会跳转到无权限页面
- ECharts 图表

## 开发

```bash
# 安装依赖（Node 版本需满足上方要求）
npm ci

# 启动开发服务（Vite，默认端口 5173，host 已放开局域网访问）
npm run dev
```

浏览器访问：`http://localhost:5173`

## 本地环境接口代理

修改 `vite.config.ts` 顶部 `proxyTarget` 的代理地址（与原 vue.config.js 的代理规则一致）：

- `/DEV-API` 的 `target`：clklog-api 接口地址，例如 `http://YOUR_DOMAIN/api`
- `/DEV-API-MANAGE` 的 `target`：clklog-manage 接口地址，例如 `http://YOUR_DOMAIN/manage`
- `/DEV-APISUB` 的 `target`：订阅服务地址（默认 `https://support.clklog.com/public`）

## 生产环境接口配置

**方式一：发布前修改**

先改 `public/config.js`，再执行构建（构建时原样复制到 `dist/`）：

```js
BASE_API: "http://YOUR_DOMAIN/api"           // clklog-api 接口地址
BASE_API_MANAGE: "http://YOUR_DOMAIN/manage" // clklog-manage-api 接口地址
```

```bash
npm run build        # 先 type-check（vue-tsc）再 vite build
```

**方式二：发布后修改**

先构建，再改 `dist/config.js` 中的同样配置项。

## 其它命令

```bash
# 类型检查（vue-tsc，构建脚本已内置）
npm run type-check

# 仅构建（不含类型检查）
npm run build-only

# 预览发布环境效果
npm run preview

# 代码检查 / 自动修复
npm run lint:check
npm run lint

# 代码格式化
npm run format
```

## CI / 构建环境说明

- CI（GitHub Actions）的 `NODE_VERSION` 已同步为 `22`；
- 构建命令统一为 `npm ci` + `npm run build`（不再使用 `test:unit` 与 `NODE_OPTIONS`）；
- Docker 镜像仍以 `dist/` 目录为产物（`HTML_DIR=dist`），接口地址通过挂载 `config.js` 覆盖。

## 在线 Demo

[https://demo.clklog.com/](https://demo.clklog.com/)
