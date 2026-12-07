# 版本信息

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-11-30 |
| **升级前版本号：** |v1.4.1


# 升级说明

v1.5.0 的主要变化是 **JDK 17 升级与公共模块抽取**：

- 后端全部模块（api / init / manage / processing / receiver）运行时与编译由 JDK 1.8 升级到 **JDK 17**；
- 新增公共模块 **clklog-core**（receiver / processing / manage 共用的实体与解析逻辑）；
- 标准模式 Flink 由 1.16.1 升级：**运行镜像 `flink:1.20.5-java17`**，processing 编译依赖 **1.20.6**（pom `flink.version`）；
- 服务镜像基础镜像升级为 `eclipse-temurin:17-jre,实际是OpenJDK Runtime Environment Temurin-17.0.21.1+2 (build 17.0.21.1+2)`；
- 2026-12-07 追加基础镜像安全升级：gateway / ui 的 nginx 与 processing 的 Flink 基础镜像（详见升级内容"五"）。
- 前端 UI 全量重写为 **Vue 3**（详见升级内容"六"）。

数据接收、解析与统计口径与 v1.4.1 保持一致（已通过历史数据重放对账验证），**数据库结构无变更，无需执行任何建表语句**。

> ⚠️ **必读**：
> 1. 升级时必须在你现有的 `.env` 中补一行 `CLKLOG_VER=v1.5.0`。漏掉会导致镜像 tag 为空（如 `.../clklog/ui:`），启动报 `invalid reference format`。
> 2. 必须使用 **v1.5.0 的编排文件**（flink 容器新增了 JDK 17 模块开放配置），只改镜像 tag 不换编排文件会导致 flink 作业反复重启（详见常见问题）。

# 升级内容

## 一、运行时与依赖升级

| 组件 | v1.4.1 | v1.5.0 |
| --- | --- | --- |
| 后端运行时/编译 JDK | 1.8 | **17** |
| Flink | 1.16.1（`flink:1.16-java8` 镜像） | 运行镜像 **`flink:1.20.5-java17`**；processing 编译依赖 **1.20.6**（`flink.version`），flink-connector-kafka 升级为 `3.4.0-1.20` |
| 服务镜像基础镜像 | `openjdk:8u342-jdk` | **`eclipse-temurin:17-jre`** |
| clickhouse-jdbc | 0.4.6（http classifier 变体） | 0.4.6 自包含 jar，并显式补充 `httpclient5 5.4.1` / `httpcore5 5.2.5` |

## 二、代码结构

- 新增公共模块 **clklog-core**（`com.zcunsoft:clklog-core:1.0.0`）：receiver 与 processing 之间重复的实体（LogBean / ProjectSetting / Region 等）与解析逻辑（ExtractUtil 等）统一收口，各模块改为依赖该模块。
- **前端 UI 全量重写为 Vue 3**（package name `clklog-ui-v3`，version 3.0.0）：
  - 构建工具由 vue-cli/webpack4 切换为 **Vite 8**，语言升级 TypeScript 6（vue-tsc 类型检查内置于构建）；
  - 组件库 element-ui → **Element Plus**，状态管理 vuex → **Pinia**，ECharts 升级至 6；
  - 构建要求 **Node `^22.18.0 || >=24.12.0`**、npm >= 10（v2 版的 Node 14 与 `NODE_OPTIONS=--openssl-legacy-provider` 均废弃）；
  - 常用命令：`npm ci` → `npm run build`（内置 vue-tsc 类型检查）/ `npm run dev`（Vite，端口 5173）/ `npm run type-check` / `npm run lint`；
  - `public/config.js` → `dist/config.js` 的生产接口地址覆盖机制保持不变；
  - CI（GitHub Actions）`NODE_VERSION` 同步升级为 `22`，前端构建命令改为 `npm ci` + `npm run build`，quality-gate 前端任务由 jest 覆盖率改为 vue-tsc 类型检查。

## 三、Docker 编排文件

| 文件 | 变更 |
| --- | --- |
| `.env` | `CLKLOG_VER` 更新为 `v1.5.0` |
| `docker-compose-clklog-full.yml` | flink 容器 `FLINK_PROPERTIES` 新增 `classloader.check-leaked-classloader: false` 与 `env.java.opts.all`（`--add-opens=java.base/{util,lang,io,net,nio,lang.invoke,time,util.concurrent.atomic}=ALL-UNNAMED`），**标准模式必须使用新版编排文件** |
| `docker-compose-clklog-simple.yml` | 无实质变更（镜像 tag 随 `${CLKLOG_VER}` 更新） |
| 两个编排文件（2026-12-07 安全升级） | gateway 镜像 `clklog/nginx:1.23` → **`clklog/nginx:1.30.8`** |

## 四、数据库

`mysql_clklog.sql` 与 ClickHouse `init.sql` 均无变更，**升级无需执行任何建表语句**。

## 五、基础镜像安全升级（2026-12-07 追加，代码版本号不变）

仅基础镜像与编排文件中的镜像 tag 变更，**应用代码与统计口径无变化**，升级步骤与本文一致（替换编排文件 → 改 `CLKLOG_VER` → pull + up）。

| 组件 | 原版本 | 安全版本 | 说明 |
| --- | --- | --- | --- |
| gateway（nginx） | `clklog/nginx:1.23` | **`clklog/nginx:1.30.8`** | 编排文件已更新；tag 已推送到阿里云仓库（完整多架构） |
| clklog-ui（nginx） | `nginx:1.29-alpine` | **`nginx:1.30.8`** | ui 镜像由 CI 重新构建后自动包含 |
| processing（Flink） | `flink:1.19.3-java17` | **`flink:1.20.5-java17`** | Flink 安全版本；v1.5.0 的 `--add-opens` 与 `classloader.check-leaked-classloader` 配置在 1.20.5 上同样适用 |
| 服务镜像运行时 | — | `eclipse-temurin:17-jre`（OpenJDK Temurin-17.0.21.1+2 安全版本） | v1.5.0 已在用，本次无变化 |

# 升级步骤

以快速模式为例，标准模式把文件名换成 `docker-compose-clklog-full.yml` 即可。以下命令默认在 `clklog-docker-compose` 目录内执行。

## 1. 备份

```bash
cd ..
tar -czf clklog-compose-1.4.1.bak.tar.gz --exclude='clklog_dc_data' clklog-docker-compose
cd clklog-docker-compose
```

## 2. 停止服务

```bash
docker compose -f docker-compose-clklog-simple.yml down
```

> 不要加 `-v`（会删除数据卷）。`clklog_dc_data` 目录全程不可删除。

## 3. 替换编排文件（保留 `.env`）

```bash
tar -zxvf clklog-docker-compose-v1.5.0.tar.gz -C /tmp
PKG=/tmp/clklog-docker-compose

cp -f  $PKG/docker-compose-clklog-*.yml .
cp -f  $PKG/clklog_init.sh .
cp -rf $PKG/clklog_dc_config/. ./clklog_dc_config/     # 注意：不要覆盖 .env
```

## 4. 补充版本号（关键）

```bash
sed -i 's/^CLKLOG_VER=.*/CLKLOG_VER=v1.5.0/' .env
grep '^CLKLOG_VER=' .env          # 必须输出 CLKLOG_VER=v1.5.0
```

## 5. 拉取镜像并启动

```bash
docker compose -f docker-compose-clklog-simple.yml pull
docker compose -f docker-compose-clklog-simple.yml up -d
```

## 6. 验证

```bash
docker compose -f docker-compose-clklog-simple.yml config | grep 'image:'
```

业务镜像 tag 应全部为 `v1.5.0`：

```
image: registry.cn-shanghai.aliyuncs.com/clklog/api:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/init:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/manage:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/receiver:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/ui:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8
```

再确认容器均为 `Up`、前端可正常登录并切换项目、原有统计数据完整。标准模式还需确认 flink 后台（`http://YOUR_DOMAIN/flink/#/overview`）中 `clklog-processing` 作业处于 RUNNING 状态。

# 源码部署

v1.5.0 后端全部模块均有变更，且新增公共模块 `clklog-core`，需按以下顺序在 **JDK 17** 环境重新编译并部署：

```bash
mvn -f clklog/clklog-core/pom.xml clean install        # 公共模块先安装
mvn -f clklog/clklog-receiver/pom.xml clean package
mvn -f clklog/clklog-processing/pom.xml clean package  # 产物为 jar-with-dependencies
mvn -f clklog/clklog-api/pom.xml clean package
mvn -f clklog/clklog-manage/pom.xml clean package
mvn -f clklog/clklog-init/pom.xml clean package
```

源码部署要点：

- 各服务运行时需 JDK 17（`java -version` 输出 17）。
- 标准模式需升级 Flink 至 1.20.5，并按《环境准备说明》在 `conf/config.yaml` 中配置 `env.java.opts.all` 的 `--add-opens` 与 `classloader.check-leaked-classloader: false`。
- processing 的 `jar-with-dependencies` 放入 Flink 前需执行 `clklog-processing/scripts/flatten_mr_jar.py` 展平 multi-release jar。

# 回滚

在 `clklog-docker-compose` 目录内执行（标准模式换文件名）：

```bash
docker compose -f docker-compose-clklog-simple.yml down

cd ..
rm -rf clklog-docker-compose
tar -xzf clklog-compose-1.4.1.bak.tar.gz

cd clklog-docker-compose
docker compose -f docker-compose-clklog-simple.yml up -d
```

`clklog_dc_data` 未包含在备份包中，全程保留，回滚后历史数据完整（v1.5.0 与 v1.4.1 的数据格式完全一致）。

# 常见问题

**启动报 `invalid reference format`**：`.env` 缺少 `CLKLOG_VER=v1.5.0`，见升级步骤第 4 步。

**标准模式 flink 作业反复重启，日志报 `InaccessibleObjectException: Unable to make field ... java.util.Arrays$ArrayList.a accessible`**：flink 容器缺少 JDK 17 模块开放配置。使用 v1.5.0 编排文件即可；若为自行维护的编排文件，需在 flink 容器的 `FLINK_PROPERTIES` 中补两行：

```
classloader.check-leaked-classloader: false
env.java.opts.all: --add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED
```

**标准模式 flink 作业报 `NoClassDefFoundError`（Apache HttpClient5 相关）**：使用了未展平的 multi-release jar。请使用官方镜像（CI 构建前已自动展平），或手工执行 `flatten_mr_jar.py` 后再打包。

**能否直接用新包里的 `.env`**：不能。新包 `.env` 是默认示例值，直接覆盖会导致密码、`TOKEN_SECRET` 与现有环境不一致。只应修改原 `.env` 中的 `CLKLOG_VER`。

**是否需要重跑 `mysql_clklog.sql`**：不需要，v1.5.0 与 v1.4.1 的数据库结构完全一致。

**UI 构建报 Node 版本不匹配（EBADENGINE / Vite 启动失败）**：v1.5.0 起前端要求 Node `^22.18.0 || >=24.12.0`，请用 nvm 切换后重新构建；`NODE_OPTIONS=--openssl-legacy-provider` 不再需要。

**从更早版本（v1.4.1 之前）升级**：请先按 v1.4.1 的升级说明（见 git 历史）完成编排文件与 `.env` 的 `CLKLOG_VER` 机制迁移，再执行本次升级步骤。
