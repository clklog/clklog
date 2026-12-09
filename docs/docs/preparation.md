# ClkLog 源码安装环境准备

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-11 |

## 基础环境清单

本文档列出 ClkLog **v1.5.0** 源码编译与运行所需的操作系统及第三方基础组件版本。请根据所选运行模式提前完成安装（各组件的安装方式请参考对应的官方下载/安装文档）：

- **快速模式**：`clklog-receiver` 直接写入 ClickHouse，**无需安装 Zookeeper、Kafka、Flink**。
- **标准模式**：需安装清单中全部组件。

| 组件 | 版本要求 | 适用模式 | 说明 | 官方链接 |
| --- | --- | --- | --- | --- |
| Linux 操作系统 | Ubuntu 22.04 LTS（推荐） | 全部 | 服务器运行环境 | <https://ubuntu.com/download/server> |
| JDK | **17** | 全部 | 后端编译与运行（如 Eclipse Temurin 17 / OpenJDK 17） | <https://adoptium.net/temurin/releases/?version=17> |
| Maven | **3.6+**（推荐 3.8+） | 全部 | 后端源码编译打包 | <https://maven.apache.org/download.cgi> |
| Node.js & npm | **Node `^22.18.0 \|\| >=24.12.0`**、**npm >= 10** | 全部 | 前端 `clklog-ui`（Vue 3 + Vite 8）编译打包 | <https://nodejs.org/> |
| Python | **3.x** | 仅标准模式 | 提交 Flink 作业前展平 `clklog-processing` multi-release jar | <https://www.python.org/downloads/> |
| Nginx | **1.30.8** | 全部 | 前端静态资源托管与反向代理网关 | <https://nginx.org/en/download.html> |
| Redis | **7.0.0** | 全部 | 缓存项目配置与会话信息 | <https://redis.io/downloads/> |
| ClickHouse | **23.2.1** | 全部 | 埋点明细与统计数据存储 | <https://clickhouse.com/docs/en/install> |
| MySQL | **8.0** | 全部 | 项目配置、用户权限等管理数据存储 | <https://dev.mysql.com/downloads/mysql/> |
| Zookeeper | **3.7.2** | 仅标准模式 | Kafka 协调服务（建议修改 `admin.serverPort` 避免占用 8080 端口） | <https://zookeeper.apache.org/releases.html> |
| Kafka | **2.12-3.3.1** | 仅标准模式 | 埋点日志消息队列 | <https://kafka.apache.org/downloads> |
| Flink | **1.20.5**（Scala 2.12） | 仅标准模式 | 实时日志解析与入库作业运行环境 | <https://flink.apache.org/downloads/> |

## 版本兼容性与配置要点

1. **Java 环境**：请确保 `java -version` 与 `mvn -version` 中的 Java 版本均为 **17**。
2. **Node.js 环境**：前端已升级为 Vue 3 + Vite 8，构建必须使用满足 `^22.18.0 || >=24.12.0` 的 Node.js（如 Node 22 LTS）。
3. **Flink 1.20.5（标准模式）**：Flink 1.20.5 运行在 JDK 17 上时，必须在 Flink 安装目录 `conf/config.yaml` 中配置 JDK 17 模块开放参数与类加载器参数（具体配置见《应用部署文档》第 8 节），否则作业会报 `InaccessibleObjectException` 并反复重启。
4. **软件版本验证**：完成安装后建议逐一确认 `java -version`、`mvn -version`、`node -v`、`npm -v`、`nginx -v`、`redis-cli ping`、`clickhouse-client --version`、`mysql --version` 均可正常输出，再继续按《应用部署文档》部署服务。
