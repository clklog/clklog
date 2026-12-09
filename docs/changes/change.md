# 版本信息

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-11 |
| **升级前版本号** | v1.4.1    |


# 升级说明

v1.5.0 的主要变化是 **后端运行时全面升级至 JDK 17、抽取公共模块 `clklog-core`、Flink 升级至 1.20.5、前端 UI 全量重写为 Vue 3，以及同步升级基础镜像（`eclipse-temurin:17-jre`、`flink:1.20.5-java17`、`nginx:1.30.8`）**。

数据接收、解析与统计口径与 v1.4.1 保持一致，**MySQL 与 ClickHouse 数据库结构均无变更，升级无需执行任何建表或改表语句**。

> ⚠️ **必读**：
> 1. 升级时必须将现有 `.env` 中的版本号更新为 `CLKLOG_VER=v1.5.0`（若从更早版本升级且缺少该行，需手动补全）。漏掉或置空会导致镜像 tag 为空（如 `.../clklog/ui:`），启动报 `invalid reference format`。
> 2. 标准模式升级**必须替换使用 v1.5.0 的编排文件**（`docker-compose-clklog-full.yml` 中 `jobmanager` / `taskmanager` 新增了 JDK 17 模块开放与类加载器配置）。只改镜像 tag 不换编排文件会导致 Flink 作业反复重启（详见常见问题）。

# 升级内容

## 一、运行时与依赖升级

| 组件 | v1.4.1 | v1.5.0 |
| --- | --- | --- |
| 后端编译与运行 JDK | 1.8 | **17** |
| 服务基础镜像（api / init / manage / receiver） | `openjdk:8u342-jdk` | **`eclipse-temurin:17-jre`** |
| Flink 运行镜像与编译依赖 | `flink:1.16-java8`（1.16.1） | **`flink:1.20.5-java17`**（1.20.5） |
| `flink-connector-kafka` / `kafka-clients` | `1.16.1` / Boot 默认 `3.0.0` | **`3.4.0-1.20`** / **`3.4.0`** |
| `clickhouse-jdbc`（`clklog-processing`） | `0.4.6`（`http` classifier 变体） | **`0.4.6`**（去掉 `http` classifier），并显式引入 **`httpclient5 5.4.1`** / **`httpcore5 5.2.5`** |
| `jaxb-api`（`clklog-api` / `clklog-manage`） | 无（依赖 JDK 8 内置 JAXB） | 新增 **`2.3.1`**（适配 JDK 17 下 `jjwt 0.9.1` 解析 token） |
| 日志绑定（`clklog-processing`） | SLF4J `2.0.5` + `log4j-slf4j2-impl 2.20.0` | 统一回退为 **SLF4J `1.7.36` + `log4j-slf4j-impl 2.17.1`**（与 Spring Boot 2.6.4 一致） |
| `lombok` | `1.18.26` / Boot 默认 `1.18.22` | 统一为 **`1.18.30`**（修复 JDK 17 下编译符号解析问题） |
| 网关与前端 Nginx 镜像 | gateway：`clklog/nginx:1.23`<br>ui 基础镜像：`nginx:1.29-alpine` | **统一升级为 `1.30.8`**（gateway：`clklog/nginx:1.30.8`；ui 基础镜像：`nginx:1.30.8`） |

## 二、后端代码与构建结构调整

1. **新增聚合父工程 `clklog/pom.xml`**
   - 统一管理 `clklog-core`、`clklog-init`、`clklog-api`、`clklog-manage`、`clklog-receiver`、`clklog-processing` 6 个模块及公共依赖版本（Java 17、`maven-compiler-plugin 3.11.0` 等）。
2. **新增公共模块 `clklog-core`（`com.zcunsoft:clklog-core:1.0.0`）**
   - 将原分散在 `clklog-receiver` 与 `clklog-processing` 中重复维护的模型（`LogBean`、`PathRule`、`ProjectSetting`、`Region`）和工具类（`ExtractUtil`、`CIDRUtils`、`IOUtil`、`ObjectMapperUtil`）统一收口，并新增 `LogMessage` 接口统一 `RawMessage` 与 `QueryCriteria`。
   - 移除 `clklog-manage` 中重复的 `IOUtil`，改为依赖 `clklog-core`。
   - `clklog-core` 为编译期依赖，打包后已内嵌于各服务可执行包或 fat jar 中，**运行时无需单独部署 `clklog-core.jar`**。
3. **各后端模块变更明细**
   - **`clklog-api`、`clklog-init`**：Java 业务代码无变更；仅将 `pom.xml` 接入聚合父工程并切换至 JDK 17（`clklog-api` 补充 `jaxb-api` 并关闭增量编译 `<useIncrementalCompilation>false</useIncrementalCompilation>`），`Dockerfile` 基础镜像升级为 `eclipse-temurin:17-jre`。
   - **`clklog-manage`**：`ManageServiceImpl` 切换引用 `clklog-core` 的 `IOUtil`，删除冗余 `IOUtil`；`pom.xml` 接入聚合父工程并补充 `jaxb-api`；`Dockerfile` 升级为 `eclipse-temurin:17-jre`。
   - **`clklog-receiver`**：`RawMessage` 实现 `LogMessage` 接口，`ObjectMapperConfiguration`、`ConstsDataHolder`、`IReceiveService`、`ReceiveServiceImpl` 切换引用 `clklog-core`（删除原模块内重复的 Bean 与工具类）；`Dockerfile` 升级为 `eclipse-temurin:17-jre`。
   - **`clklog-processing`**：
     - 切换引用 `clklog-core` 并删除模块内重复 Bean 与工具类；
     - 适配 Flink 1.20.5 与 Application Mode：`JieXiJson` 移除 Flink shaded Guava `Lists.newArrayList`；`LogRichMapper` 与 `LogAnalysisClickHouseSink` 改用标准 Jackson，并在 `getGlobalJobParameters()` 强转 `ParameterTool` 捕获 `ClassCastException` 时回退读取挂载的 `config.properties`；`LogAnalysisClickHouseSink.open()` 显式设置线程上下文类加载器（TCCL）以正确加载 ClickHouse HTTP 连接实现；
     - `pom.xml` 中 `maven-surefire-plugin` 增加 JDK 17 `--add-opens` 参数；
     - 新增 `scripts/flatten_mr_jar.py`：展平 `jar-with-dependencies` 中 `META-INF/versions/<n>/` 下的 multi-release 类（解决 Flink `ChildFirstClassLoader` 不解析 MR 目录导致 ClickHouse HttpClient5 相关类报 `NoClassDefFoundError` 的问题）；
     - `Dockerfile` 升级为 `flink:1.20.5-java17`，并对复制进镜像的 jar 增加 `chmod 644`（确保 `flink` 用户可读）。

## 三、前端 UI 全量重写为 Vue 3

前端模块 `clklog-ui` 由原 Vue 2（package name `clklog` v1.0.0）全量重写为 Vue 3（package name `clklog-ui-v3` v3.0.0），页面结构、路由与后端接口协议保持对齐：

- **技术栈升级**：
  - 核心框架与构建工具：`vue 2.6.10` + `vue-cli 4`（webpack 4） → **`vue ^3.5.40` + `vite ^8.1.5` + `typescript ~6.0.0`**（`npm run build` 内置 `vue-tsc --build` 类型检查）；
  - 组件库与生态：`element-ui 2.13.2` → **`element-plus ^2.14.5`**；`vuex 3.1.0` → **`pinia ^4.0.2`**；`vue-router 3.0.2` → **`^5.2.0`**；`echarts 4.2.1` → **`^6.1.0`**；`axios ^1.7.9` → **`^1.20.0`**；
  - 新增页面/组件：密码过期修改页（`views/login/expire.vue`）、系统管理独立筛选栏（`views/sys-manage/component/filterBar.vue`）、以及趋势分析/设备分析/渠道分析/用户行为与忠诚度分析等模块按 Vue 3 组合式 API 重构拆分。
- **构建与配置变化**：
  - **Node.js 要求**：升级为 **`^22.18.0 || >=24.12.0`**、npm >= 10；不再需要旧版 Node 14/18 兼容参数 `NODE_OPTIONS=--openssl-legacy-provider`；
  - **常用脚本**：`npm ci` → `npm run build`（含类型检查） / `npm run build-only` / `npm run dev`（Vite 默认端口 `5173`） / `npm run type-check` / `npm run lint`；
  - **代理与运行时配置**：本地开发代理从 `vue.config.js` 迁移至 `vite.config.ts`（`proxyTarget`）；`public/config.js`（打包后为 `dist/config.js`）扩展支持 `BASE_API_AUTHMANAGE`、`BASE_API_UPSAPI`、`clklog_api_timeout`、`clklog_api_load_maxtime`、`copyRight`、`is_clklog_demo_environment`、`copyRightUrl` 等字段（Docker 部署继续挂载 `clklog_dc_config/ui/config.js`，可兼容直接沿用）；
  - **镜像基础镜像**：`clklog-ui/Dockerfile` 由 `nginx:1.29-alpine` 升级为 **`nginx:1.30.8`**。

## 四、Docker 编排与部署文件

`clklog-docker-compose-v1.4.1` 与 `clklog-docker-compose-v1.5.0` 两个发布包均为 **18 个文件**，目录结构完全一致、无增删。其中 15 个文件完全一致（`*-base.yml`、`clklog_init.sh` 及 `clklog_dc_config/` 下 12 个配置/初始化文件均无任何内容变更），**实质变更 3 个文件**：

| 文件 | 变更内容 |
| --- | --- |
| `.env` | `CLKLOG_VER=v1.4.1` → **`CLKLOG_VER=v1.5.0`** |
| `docker-compose-clklog-simple.yml` | `gateway` 镜像 `registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.23` → **`registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8`**（其余 5 个业务服务通过 `${CLKLOG_VER}` 自动切换为 `v1.5.0`） |
| `docker-compose-clklog-full.yml` | 1. `gateway` 镜像 `registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.23` → **`registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8`**；<br>2. `jobmanager` 与 `taskmanager` 的 `FLINK_PROPERTIES` 均新增两行：<br>`classloader.check-leaked-classloader: false`<br>`env.java.opts.all: --add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED` |

> 说明：源码仓内 `deploy/compose-template/` 与发布包同步更新（仅比发布包多一个 `README.md` 模板说明文件，`.env` 中 `CLKLOG_VER` 为占位符 `VER_PLACEHOLDER`）。

## 五、数据库

`mysql_clklog.sql`（位于 `clklog-init` 与 `clklog_dc_config/init/`）以及 ClickHouse `init.sql`、各统计表建表及定时任务 SQL 脚本均与 v1.4.1 完全一致，**升级无需执行任何建表或数据结构迁移语句**。

## 六、CI/CD 与配套文档调整

- **GitHub Actions（`.github/workflows/`）**：`ci.yml`、`release.yml`、`quality-gate.yml`、`deploy-test.yml`、`deploy-devtest.yml` 全面切换至 `JAVA_VERSION: "17"` 与 `NODE_VERSION: "22"`；后端构建改为在 `clklog/` 目录通过聚合 POM 执行 `mvn -B -ntp -pl <module> -am`；移除原 runner 内存替换 `openjdk:8` Dockerfile 的临时补丁；`release.yml` 在打包 `clklog-processing` 镜像前自动调用 `scripts/flatten_mr_jar.py`；`quality-gate.yml` 前端校验由 Jest 覆盖率调整为 `npm run type-check`（`vue-tsc`）。
- **部署文档（`docs/docs/`）**：`preparation.md`、`deployment.md`、`docker.md` 同步更新为 JDK 17、Nginx 1.30.8、Flink 1.20.5（含 `conf/config.yaml` 模块开放配置）、`clklog-core` 聚合编译及 Vue 3 构建说明。

# 升级步骤

以下以**快速模式**（`docker-compose-clklog-simple.yml`）为例，**标准模式**将命令中的文件名替换为 `docker-compose-clklog-full.yml` 即可。默认在现有 `clklog-docker-compose` 部署目录内执行。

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

> ⚠️ 不要加 `-v` 参数（会删除数据卷）。`clklog_dc_data` 目录全程不可删除。

## 3. 替换编排文件（保留现有 `.env`）

```bash
tar -zxvf clklog-docker-compose-v1.5.0.tar.gz -C /tmp
PKG=/tmp/clklog-docker-compose

cp -f  $PKG/docker-compose-clklog-*.yml .
cp -f  $PKG/clklog_init.sh .
# 注意：不要覆盖现有的 .env；若曾自定义过 clklog_dc_config/ 下配置（两版内容一致），也可跳过复制该目录
cp -rf $PKG/clklog_dc_config/. ./clklog_dc_config/
```

> 💡 标准模式必须执行本步骤替换 `docker-compose-clklog-full.yml`，以生效 Flink 1.20.5 + JDK 17 所需的 `FLINK_PROPERTIES` 配置。

## 4. 更新版本号（关键）

```bash
grep -q '^CLKLOG_VER=' .env && sed -i 's/^CLKLOG_VER=.*/CLKLOG_VER=v1.5.0/' .env || sed -i '/^PROJECT_NAME=/a CLKLOG_VER=v1.5.0' .env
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

确认业务镜像 tag 全部为 `v1.5.0`，gateway 为 `1.30.8`（快速模式输出如下；标准模式还会包含 `processing:v1.5.0`、kafka 与 zookeeper）：

```text
image: registry.cn-shanghai.aliyuncs.com/clklog/api:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/init:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/manage:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/receiver:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/ui:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8
```

随后检查所有容器状态均为 `Up`（或 `healthy`），登录前端页面确认菜单、图表、项目切换与历史统计数据正常。**标准模式**还需进入 Flink 控制台（`http://YOUR_DOMAIN/flink/#/overview`）确认 `clklog-processing` 作业处于 `RUNNING` 状态。

# 源码部署

v1.5.0 前后端均有重大架构升级，源码部署请按以下要点逐项更新：

1. **后端编译（JDK 17 + 聚合 POM）**
   - 编译与运行环境均需切换为 **JDK 17**（`java -version` 输出 17），Maven 3.6+。
   - 在聚合 POM 一次编译全部后端模块（Maven reactor 会自动先编译 `clklog-core`，无需单独 `mvn install`）：
     ```bash
     mvn -f clklog/pom.xml clean package
     ```
     或按需构建单个模块及其依赖（例如 `mvn -f clklog/pom.xml -pl clklog-manage -am clean package`）。
   - 替换部署 `clklog-api`、`clklog-init`、`clklog-manage`、`clklog-receiver`、`clklog-processing` 产物后重启服务；**无需单独部署 `clklog-core.jar`**。

2. **Flink 升级与数据处理任务（仅标准模式）**
   - 将 Flink 升级至 **1.20.5**（`flink-1.20.5-bin-scala_2.12.tgz`）。
   - 在 Flink `conf/config.yaml` 中追加 JDK 17 模块开放配置（若沿用旧版 `conf/flink-conf.yaml` 请使用单行无引号格式）：
     ```yaml
     classloader:
       check-leaked-classloader: false
     env:
       java:
         opts:
           all: "--add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED"
     ```
   - `clklog-processing` 的 `jar-with-dependencies` 在提交到 Flink 前，**必须执行展平脚本**：
     ```bash
     python3 clklog/clklog-processing/scripts/flatten_mr_jar.py clklog/clklog-processing/target/clklog-processing-1.3.1-jar-with-dependencies.jar
     ```
   - 使用 `/usr/local/services/flink-1.20.5/bin/flink run` 提交作业（如需从旧版状态恢复，可通过 `-s <checkpoint路径>` 指定 checkpoint）。

3. **前端编译部署（Vue 3 + Node 22+）**
   - 构建环境需升级至 **Node.js `^22.18.0 || >=24.12.0`**（npm >= 10），废弃旧版 `NODE_OPTIONS=--openssl-legacy-provider`。
   - 执行构建并替换静态资源目录 `dist/`（发布前后可通过 `public/config.js` 或 `dist/config.js` 调整 `BASE_API` / `BASE_API_MANAGE`）：
     ```bash
     cd clklog/clklog-ui
     npm ci
     npm run build
     ```

# 回滚

在 `clklog-docker-compose` 目录内执行（标准模式请将文件名替换为 `docker-compose-clklog-full.yml`）：

```bash
docker compose -f docker-compose-clklog-simple.yml down

cd ..
rm -rf clklog-docker-compose
tar -xzf clklog-compose-1.4.1.bak.tar.gz

cd clklog-docker-compose
docker compose -f docker-compose-clklog-simple.yml up -d
```

`clklog_dc_data` 未包含在备份包中且全程保留，回滚后历史数据与 v1.4.1 完全兼容。

# 常见问题

**启动报 `invalid reference format`**：`.env` 缺少 `CLKLOG_VER=v1.5.0` 或值为空，见升级步骤第 4 步。

**标准模式 Flink 作业反复重启，日志报 `InaccessibleObjectException: Unable to make field ... java.util.Arrays$ArrayList.a accessible`**：Flink 容器缺少 JDK 17 模块开放配置。请确认已使用 v1.5.0 的 `docker-compose-clklog-full.yml`；若使用自定义编排文件，需在 `jobmanager` 和 `taskmanager` 的 `FLINK_PROPERTIES` 中补充：

```text
classloader.check-leaked-classloader: false
env.java.opts.all: --add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED
```

**标准模式 Flink 作业报 `NoClassDefFoundError`（Apache HttpClient5 / ClickHouse 连接实现相关）**：使用了未展平的 multi-release jar。请使用官方 `clklog/processing:v1.5.0` 镜像，或源码部署时先执行 `clklog-processing/scripts/flatten_mr_jar.py` 再提交作业。

**能否直接用新包里的 `.env`**：不能。新包 `.env` 为默认示例值，直接覆盖会导致数据库密码、`TOKEN_SECRET`、`PROCESSING_JOB_ID` 与现有环境不一致。只应在原 `.env` 上更新 `CLKLOG_VER=v1.5.0`。

**是否需要重跑 `mysql_clklog.sql` 或 ClickHouse `init.sql`**：不需要，v1.5.0 与 v1.4.1 数据库结构完全一致。

**源码构建 `clklog-ui` 报 Node 版本不匹配（`EBADENGINE` / Vite 启动失败）**：v1.5.0 起前端要求 Node `^22.18.0 || >=24.12.0`，请升级或使用 `nvm` 切换 Node 版本后重试，且不要再设置 `NODE_OPTIONS=--openssl-legacy-provider`。

**从更早版本（v1.4.1 之前）跨版本升级**：请先参考 `v1.4.1` 的变更说明完成容器编排结构及 `.env` 中 `CLKLOG_VER` 机制的迁移，再按本指南升级至 `v1.5.0`。
