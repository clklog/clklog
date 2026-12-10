# ClkLog v1.5.0 版本变更说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-10 |
| **升级前版本号** | v1.4.1    |

## 一、更新概要

v1.5.0 是一次**底层技术升级**。功能、统计口径和数据库结构都没有变化，历史数据可以直接沿用。

**升级了什么**

- 后端运行环境：JDK 8 → **JDK 17**
- 数据处理（仅标准模式）：Flink 1.16 → **Flink 1.20.5**
- 前端界面：基于 **Vue 3** 重写，页面和使用方式不变
- 网关与前端镜像：Nginx 统一升级为 **1.30.8**
- 源码结构：新增公共模块 `clklog-core`，后端改为在 `clklog/` 目录统一编译（仅影响二次开发）

**没有变化**

- 功能、数据接收与统计口径
- MySQL、ClickHouse 表结构（升级无需执行任何 SQL）
- Docker 部署包中的配置文件（`clklog_dc_config/`）

## 二、升级需要做什么

| 部署方式 | 需要做什么 |
| --- | --- |
| Docker 快速模式 | 替换编排文件、修改 `.env` 中的版本号，然后重启，停机几分钟 |
| Docker 标准模式 | 同上；另需关注 Flink 作业的状态恢复 |
| 源码部署 | 编译机安装 JDK 17、Node.js 22.18+ 重新编译打包；服务器换用 JDK 17（标准模式另需 Flink 1.20.5）后替换部署 |

升级步骤、注意事项和回滚方法，请参阅 **[升级操作手册](upgrade.md)**。

---

## 附录：技术变更明细（供开发与运维参考）

### A. 版本对照

| 组件 | v1.4.1 | v1.5.0 |
| --- | --- | --- |
| JDK（编译与运行） | 1.8 | **17** |
| 服务镜像（api / init / manage / receiver） | `openjdk:8u342-jdk` | **`eclipse-temurin:17-jre`** |
| Flink | `flink:1.16-java8`（1.16.1） | **`flink:1.20.5-java17`**（1.20.5） |
| `flink-connector-kafka` / `kafka-clients` | `1.16.1` / `3.0.0` | **`3.4.0-1.20`** / **`3.4.0`**（receiver 同步升级） |
| `clickhouse-jdbc`（processing） | `0.4.6` `http` 变体 | **`0.4.6`** 标准变体 + `httpclient5 5.4.1` / `httpcore5 5.2.5` |
| `jaxb-api`（api / manage） | 无 | **`2.3.1`**（JDK 17 下 JWT 解析需要） |
| 日志绑定（processing） | SLF4J `2.0.5` + `log4j-slf4j2-impl 2.20.0` | **SLF4J `1.7.36` + `log4j-slf4j-impl 2.17.1`** |
| `lombok` | `1.18.26` / `1.18.22` | **`1.18.30`** |
| Nginx 镜像 | gateway `1.23`，ui `nginx:1.29-alpine` | **`1.30.8`** |
| Node.js（前端构建） | `>=8.9` | **`^22.18.0 \|\| >=24.12.0`**，npm >= 10 |

### B. 后端

- 新增聚合父工程 `clklog/pom.xml`，统一管理 6 个模块及依赖版本。
- 新增公共模块 `clklog-core`：
  - 收拢 receiver、processing 中重复的模型与工具类：`LogBean`、`PathRule`、`ProjectSetting`、`Region`、`ExtractUtil`、`CIDRUtils`、`IOUtil`、`ObjectMapperUtil`；
  - 新增 `LogMessage` 接口；
  - manage 也改用其中的 `IOUtil`；
  - 打包时已内嵌到各服务，运行时无需单独部署。
- `clklog-api`、`clklog-init`：业务代码无变更，仅切换为 JDK 17 构建。
- `clklog-processing` 适配 Flink 1.20.5：
  - 读取配置：拿不到全局参数时，回退读取**工作目录**下的 `config.properties`；
  - 连接 ClickHouse：显式设置线程上下文类加载器；新增 `scripts/flatten_mr_jar.py`，展平 multi-release jar（不展平会报 `NoClassDefFoundError`）；
  - 移除 Flink 内部的 Guava 依赖，改用标准 Jackson。

### C. 前端

- `clklog-ui` 由 Vue 2 全量重写为 Vue 3，页面结构、路由和后端接口保持一致。
- 主要依赖：`vue 3` + `vite 8` + `typescript 6` + `element-plus` + `pinia` + `echarts 6`。
- `npm run build` 内置类型检查；本地开发代理配置从 `vue.config.js` 迁到 `vite.config.ts`。
- `config.js` 新增 `clklog_api_timeout`、`is_clklog_demo_environment` 等可选项：
  - 旧版 `config.js`（只有 `BASE_API`、`BASE_API_MANAGE`）可以直接沿用；
  - 不配置 `clklog_api_timeout` 时，接口超时为 60 秒（源码默认配置为 120 秒）。
- 源码中的 `views/login/expire.vue`、`views/sys-manage/component/filterBar.vue` 未接入路由，界面上不可见。

### D. Docker 部署包

两个版本的发布包都是 18 个文件，只有 3 个文件有变化：

| 文件 | 变更内容 |
| --- | --- |
| `.env` | `CLKLOG_VER` 改为 `v1.5.0` |
| `docker-compose-clklog-simple.yml` | gateway 镜像改为 `clklog/nginx:1.30.8` |
| `docker-compose-clklog-full.yml` | gateway 镜像改为 `clklog/nginx:1.30.8`；`jobmanager` / `taskmanager` 新增 JDK 17 模块开放参数和类加载器参数 |

源码仓的 `deploy/compose-template/` 已同步更新。

### E. CI/CD 与文档

- GitHub Actions 切换为 JDK 17 / Node 22，后端通过聚合 POM 构建，发布 processing 镜像前自动展平 jar，前端校验改为 `npm run type-check`。
- 部署文档同步更新为 JDK 17、Flink 1.20.5、Nginx 1.30.8、Vue 3 构建方式；源码部署改为在编译机上编译打包，服务器只部署发布包。
- 升级文档拆分为本文与《[升级操作手册](upgrade.md)》。
