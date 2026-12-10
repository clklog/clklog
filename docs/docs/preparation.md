# ClkLog 源码安装部署说明 —— 环境准备

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-10 |

## 1. 环境准备

源码部署分为**编译机**和**服务器**两类环境：编译机负责编译源码、制作发布包；服务器只运行服务，不放源码，也不需要安装编译工具。

各组件的安装方式请参考对应的官方文档。

### 1.1 编译机环境

编译机可以是开发机或 CI 环境，操作系统不限。打包命令是 bash 脚本，Windows 请在 Git Bash 或 WSL 中执行。

| 组件 | 版本要求 | 说明 | 官方链接 |
| --- | --- | --- | --- |
| JDK | **17** | 后端编译（如 Eclipse Temurin 17 / OpenJDK 17） | <https://adoptium.net/temurin/releases/?version=17> |
| Maven | **3.6+**（推荐 3.8+） | 后端编译打包 | <https://maven.apache.org/download.cgi> |
| Node.js & npm | **Node `^22.18.0 \|\| >=24.12.0`**、**npm >= 10** | 前端 `clklog-ui`（Vue 3 + Vite 8）编译打包 | <https://nodejs.org/> |
| Python | **3.x** | 展平 `clklog-processing` 的 jar（仅标准模式需要） | <https://www.python.org/downloads/> |

### 1.2 服务器环境

请根据所选运行模式安装：

- **快速模式**：`clklog-receiver` 直接写入 ClickHouse，只需安装下表组件，**无需 Zookeeper、Kafka、Flink**。
- **标准模式**：`clklog-receiver` 写入 Kafka，由 Flink 消费处理后写入 ClickHouse，需在下表基础上再安装 1.3 节的组件。

| 组件 | 版本要求 | 说明 | 官方链接 |
| --- | --- | --- | --- |
| Linux 操作系统 | Ubuntu 22.04 LTS（推荐） | 服务器运行环境 | <https://ubuntu.com/download/server> |
| JDK | **17** | 后端服务运行（如 Eclipse Temurin 17 / OpenJDK 17） | <https://adoptium.net/temurin/releases/?version=17> |
| Nginx | **1.30.8** | 前端静态资源托管与反向代理网关 | <https://nginx.org/en/download.html> |
| Redis | **7.0** | 缓存项目配置与会话信息 | <https://redis.io/downloads/> |
| ClickHouse | **23.2.1** | 埋点明细与统计数据存储 | <https://clickhouse.com/docs/en/install> |
| MySQL | **8.4** | 项目配置、用户权限等管理数据存储 | <https://dev.mysql.com/downloads/mysql/> |

### 1.3 服务器环境（标准模式额外组件）

| 组件 | 版本要求 | 说明 | 官方链接 |
| --- | --- | --- | --- |
| Zookeeper | **3.9.2** | Kafka 协调服务（建议修改 `admin.serverPort` 避免占用 8080 端口） | <https://zookeeper.apache.org/releases.html> |
| Kafka | **3.6.2** | 埋点日志消息队列 | <https://kafka.apache.org/downloads> |
| Flink | **1.20.5**（Scala 2.12） | 实时日志解析与入库作业运行环境 | <https://flink.apache.org/downloads/> |

> ⚠️ **Flink 配置要点**：Flink 1.20.5 运行在 JDK 17 上时，必须确保安装目录下 `conf/config.yaml` 中的 `env.java.opts.all` 包含所需的模块开放参数，并配置类加载器参数（具体做法见[应用部署](deployment.md)第 8 节；Flink 自带的配置文件通常已有 `env.java.opts.all`，应在原值上补充，不要重复追加）。缺少这些参数时，作业会报 `InaccessibleObjectException` 并反复重启。
>
> 另外，Flink 集群需要在 `clklog-processing` 的工作目录下启动，否则作业找不到 `config.properties`，同样见第 8 节。

### 1.4 安装验证

安装完成后，确认下面命令都能正常输出，再继续[应用部署](deployment.md)。

- **编译机**：`java -version` 与 `mvn -version` 中的 Java 版本都应为 **17**。

  ```bash
  java -version
  mvn -version
  node -v
  npm -v
  python3 --version   # 仅标准模式需要
  ```

- **服务器（快速模式）**：

  ```bash
  java -version
  nginx -v
  redis-cli ping
  clickhouse-client --version
  mysql --version
  ```

- **服务器（标准模式）**：先执行上面快速模式的命令，再验证额外组件（命令位于各自安装目录的 `bin` 下）：

  ```bash
  zkServer.sh version
  kafka-topics.sh --version
  flink --version
  ```

---

环境准备完成后，请继续阅读 [ClkLog 源码安装部署说明 —— 应用部署](deployment.md)。
