# ClkLog 源码安装部署说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-11 |

## 1. 环境准备

本节列出 ClkLog **v1.5.0** 源码编译与运行所需的操作系统及第三方基础组件。请根据所选运行模式提前完成安装（各组件的安装方式请参考对应的官方文档）：

- **快速模式**：`clklog-receiver` 直接写入 ClickHouse，**无需安装 Zookeeper、Kafka、Flink**。
- **标准模式**：需安装清单中全部组件。

### 1.1 基础环境清单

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

### 1.2 版本兼容性与配置要点

1. **Java 环境**：请确保 `java -version` 与 `mvn -version` 中的 Java 版本均为 **17**。
2. **Node.js 环境**：前端已升级为 Vue 3 + Vite 8，构建必须使用满足 `^22.18.0 || >=24.12.0` 的 Node.js（如 Node 22 LTS）。
3. **Flink 1.20.5（标准模式）**：运行在 JDK 17 上时，必须在安装目录 `conf/config.yaml` 中配置模块开放参数和类加载器参数（具体配置见第 9 节）。

   未配置时，作业会报 `InaccessibleObjectException` 并反复重启。

4. **软件版本验证**：安装完成后，先确认下面命令都能正常输出，再继续第 2 节：

   `java -version`、`mvn -version`、`node -v`、`npm -v`、`nginx -v`、`redis-cli ping`、`clickhouse-client --version`、`mysql --version`。

---

## 2. 部署前准备与源码编译

本文档以单台 Ubuntu 22.04 服务器为例，`YOUR_DOMAIN` 指代服务器 IP 或域名。

示例里的数据库密码使用默认值：ClickHouse `default` / `123456`，MySQL `root` / `123456`，Redis 无密码。

实际部署时请换成您自己的环境。

请确认已完成第 1 节的组件安装，并已将 `clklog-1.5.0` 源码上传或解压至服务器（本文假设源码根目录为 `/usr/local/src/clklog-1.5.0`）。

### 2.1 运行模式说明

- **快速模式**：`clklog-receiver` 将日志直接写入 ClickHouse，无需部署 Zookeeper、Kafka、Flink 与 `clklog-processing`。
- **标准模式**：`clklog-receiver` 将日志写入 Kafka，由 Flink 运行 `clklog-processing` 消费处理后写入 ClickHouse。

### 2.2 端口规划（单机部署）

为避免端口冲突，各服务规划端口如下：

| 服务 | 端口 | 说明 |
| --- | --- | --- |
| `clklog-init` | `8001` | ClickHouse 建库建表及定时统计计算 |
| `clklog-receiver` | `8002` | 埋点日志接收服务 |
| `clklog-api` | `8087` | 统计分析查询接口 |
| `clklog-manage` | `8091` | 项目、账号及过滤规则管理接口 |
| `Flink Web UI` | `8081` | 仅标准模式，Flink 控制台 |
| `Nginx` | `80` | 统一入口与前端静态资源服务 |

### 2.3 编译全部后端模块

后端由 `clklog/pom.xml` 聚合管理，包含 `clklog-core`、`clklog-init`、`clklog-api`、`clklog-manage`、`clklog-receiver`、`clklog-processing`。

请先确认 `java -version` 为 **JDK 17**，再一次性编译：

```bash
cd /usr/local/src/clklog-1.5.0/clklog
mvn clean package -DskipTests
```

编译成功后，各服务产物路径如下：
- `clklog-init/target/clklog-init-1.3.1.jar`
- `clklog-manage/target/clklog-manage-1.3.1.jar`
- `clklog-api/target/clklog-api-1.3.1.jar`
- `clklog-receiver/target/clklog-receiver-1.3.1.jar`
- `clklog-processing/target/clklog-processing-1.3.1-jar-with-dependencies.jar`

> 💡 **说明**：公共模块 `clklog-core` 已在构建过程中自动打包进各业务服务的 jar 中，**运行时无需单独部署 `clklog-core.jar`**。

---

## 3. 数据库与消息队列初始化

### 3.1 初始化 MySQL

执行建库建表脚本（会自动创建 `clklog` 数据库、数据表、默认管理员账号 `admin`/`clklog` 以及默认项目 `clklogapp`）：

```bash
mysql -u root -p123456 < /usr/local/src/clklog-1.5.0/clklog/clklog-init/scripts_init/mysql/mysql_clklog.sql
```

验证表是否导入成功：

```bash
mysql -u root -p123456 -e "USE clklog; SHOW TABLES;"
```

### 3.2 创建 Kafka Topic（仅标准模式需要）

```bash
/usr/local/services/kafka_2.12-3.3.1/bin/kafka-topics.sh \
  --create --if-not-exists \
  --bootstrap-server 127.0.0.1:9092 \
  --replication-factor 1 \
  --partitions 6 \
  --topic clklog
```

---

## 4. 部署初始化服务 clklog-init（必须最先启动）

ClkLog 初始化服务，用于 ClickHouse 数据库初始化和定时脚本任务配置。

1. 创建工作目录并复制 jar 与 `scripts` 脚本目录：

   ```bash
   mkdir -p /usr/local/services/clklog-init
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-init/target/clklog-init-1.3.1.jar /usr/local/services/clklog-init/clklog-init.jar
   cp -r /usr/local/src/clklog-1.5.0/clklog/clklog-init/scripts /usr/local/services/clklog-init/
   chmod 500 /usr/local/services/clklog-init/clklog-init.jar
   ```

2. 创建配置文件 `/usr/local/services/clklog-init/application.yml`：

   ```bash
   cat > /usr/local/services/clklog-init/application.yml <<'EOF'
   server:
     port: 8001
   logging:
     file:
       path: log
   spring:
     application.name: clklog-init
     datasource:
       clickhouse:
         jdbc-url: jdbc:clickhouse://localhost:8123/default
         username: default
         password: 123456
         driver-class-name: com.clickhouse.jdbc.ClickHouseDriver
         socket_timeout: 300000
   init:
     log-db: clklog
     quartz-enabled: true
     event-session-across-day: 2
     quartz:
       area_detail_bydate: '0 */1 * * * ?'
       visituri_summary_bydate: '0 */1 * * * ?'
       flow_trend_bydate: '0 */1 * * * ?'
       flow_trend_byhour: '0 */1 * * * ?'
       searchword_detail_bydate: '0 */1 * * * ?'
       channel_detail_bydate: '0 */1 * * * ?'
       device_detail_bydate: '0 */1 * * * ?'
       sourcesite_detail_bydate: '0 */1 * * * ?'
       crashed_detail_bydate: '0 */1 * * * ?'
       user_pv_bydate: '0 */1 * * * ?'
       user_visit_bydate: '0 */1 * * * ?'
       user_visittime_bydate: '0 */1 * * * ?'
       visitor_detail_bydate: '0 */1 * * * ?'
       visitor_life_bydate: '0 */1 * * * ?'
       visituri_detail_bydate: '0 */1 * * * ?'
       visitor_detail_byinfo: '0 */1 * * * ?'
       visitor_detail_bysession: '0 */1 * * * ?'
   EOF
   ```

3. 创建 systemd 服务并启动（务必设置 `WorkingDirectory` 以便程序读取同目录下的 `application.yml` 和 `scripts`）：

   ```bash
   cat > /etc/systemd/system/clklog-init.service <<'EOF'
   [Unit]
   Description=clklog-init
   After=syslog.target network.target

   [Service]
   WorkingDirectory=/usr/local/services/clklog-init
   ExecStart=/usr/local/services/clklog-init/clklog-init.jar
   SuccessExitStatus=143
   Restart=on-failure
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   EOF

   systemctl daemon-reload
   systemctl enable --now clklog-init
   ```

4. 等待约 15 秒后，验证 ClickHouse `clklog` 数据库与表是否已自动建好：

   ```bash
   sleep 15
   clickhouse-client -u default --password 123456 -q "SHOW TABLES FROM clklog"
   ```

   能看到多张统计表和 `log_analysis` 表即说明初始化成功；若为空可查看 `/usr/local/services/clklog-init/log/` 或 `journalctl -u clklog-init -n 50`。

---

## 5. 部署管理接口 clklog-manage

ClkLog 管理接口，提供 clklog-ui 前端的项目管理、账号管理及数据清洗过滤接口。

1. 创建工作目录并复制 jar 与 `setting` 词表目录：

   ```bash
   mkdir -p /usr/local/services/clklog-manage
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-manage/target/clklog-manage-1.3.1.jar /usr/local/services/clklog-manage/clklog-manage.jar
   cp -r /usr/local/src/clklog-1.5.0/clklog/clklog-manage/setting /usr/local/services/clklog-manage/
   chmod 500 /usr/local/services/clklog-manage/clklog-manage.jar
   ```

2. 创建配置文件 `/usr/local/services/clklog-manage/application.yml`：

   ```bash
   cat > /usr/local/services/clklog-manage/application.yml <<'EOF'
   springdoc:
     swagger-ui:
       enabled: true
       tagsSorter: alpha
     api-docs:
       path: /manage/v3/api-docs
       enabled: true
     group-configs:
       - group: 'default'
         paths-to-match: '/**'
         packages-to-scan: com.zcunsoft.clklog.manage.controllers,com.zcunsoft.clklog.sysmgmt.controllers
   server:
     port: 8091
   spring:
     application.name: clklog-manage
     datasource:
       mysql:
         jdbc-url: jdbc:mysql://localhost:3306/clklog?characterEncoding=UTF-8&useTimezone=true&serverTimezone=GMT%2B8
         username: root
         password: 123456
         driver-class-name: com.mysql.cj.jdbc.Driver
       clickhouse:
         jdbc-url: jdbc:clickhouse://localhost:8123/clklog
         username: default
         password: 123456
         driver-class-name: com.clickhouse.jdbc.ClickHouseDriver
     redis:
       host: localhost
       port: 6379
       database: 0
       password:
   token:
     header: Authorization
     secret: c609737e578978eccc64cef4be680
     expireTime: 300
   logging:
     file:
       path: log
   clklog-common:
     access-control-allow-origin-patterns: "*"
     anonymous-method-list: /auth/login
   clklog-manage:
     log-store-path: /usr/local/services/clklog-receiver/log
   EOF
   ```

   > ⚠️ `token.secret` 必须与下文 `clklog-api` 的 `token.secret` 保持完全一致，否则登录后统计查询接口会鉴权失败。

3. 创建 systemd 服务并启动：

   ```bash
   cat > /etc/systemd/system/clklog-manage.service <<'EOF'
   [Unit]
   Description=clklog-manage
   After=syslog.target network.target

   [Service]
   WorkingDirectory=/usr/local/services/clklog-manage
   ExecStart=/usr/local/services/clklog-manage/clklog-manage.jar
   SuccessExitStatus=143
   Restart=on-failure
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   EOF

   systemctl daemon-reload
   systemctl enable --now clklog-manage
   systemctl status clklog-manage --no-pager
   ```

---

## 6. 部署统计接口 clklog-api

ClkLog 统计接口，提供 clklog-ui 前端各维度数据的查询与统计分析接口。

1. 创建工作目录并复制 jar：

   ```bash
   mkdir -p /usr/local/services/clklog-api
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-api/target/clklog-api-1.3.1.jar /usr/local/services/clklog-api/clklog-api.jar
   chmod 500 /usr/local/services/clklog-api/clklog-api.jar
   ```

2. 创建配置文件 `/usr/local/services/clklog-api/application.yml`：

   ```bash
   cat > /usr/local/services/clklog-api/application.yml <<'EOF'
   springdoc:
     swagger-ui:
       enabled: true
       tagsSorter: alpha
     api-docs:
       path: /api/v3/api-docs
       enabled: true
     group-configs:
       - group: 'default'
         paths-to-match: '/**'
         packages-to-scan: com.zcunsoft.clklog.api.controllers
   server:
     port: 8087
   spring:
     application.name: clklog-api
     security:
       user:
         name: admin
         password: clklog-actuator-password
     datasource:
       clickhouse:
         jdbc-url: jdbc:clickhouse://localhost:8123/clklog
         username: default
         password: 123456
         driver-class-name: com.clickhouse.jdbc.ClickHouseDriver
         connection-timeout: 20000
         socket-timeout: 60000
         maximum-pool-size: 5
     redis:
       host: localhost
       port: 6379
       database: 0
       password:
   token:
     header: Authorization
     secret: c609737e578978eccc64cef4be680
     expireTime: 300
   logging:
     file:
       path: log
   clklog-common:
     access-control-allow-origin-patterns: "*"
   clklog-api:
     project-name: clklogapp
   EOF
   ```

3. 创建 systemd 服务并启动：

   ```bash
   cat > /etc/systemd/system/clklog-api.service <<'EOF'
   [Unit]
   Description=clklog-api
   After=syslog.target network.target

   [Service]
   WorkingDirectory=/usr/local/services/clklog-api
   ExecStart=/usr/local/services/clklog-api/clklog-api.jar
   SuccessExitStatus=143
   Restart=on-failure
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   EOF

   systemctl daemon-reload
   systemctl enable --now clklog-api
   systemctl status clklog-api --no-pager
   ```

---

## 7. 编译部署前端 clklog-ui

ClkLog 前端项目，用于统计分析展示和系统相关功能配置。

`clklog-ui` 基于 **Vue 3 + Vite 8 + TypeScript 6 + Element Plus + Pinia** 构建，需使用 Node.js `^22.18.0 || >=24.12.0`。

1. 安装依赖：

   ```bash
   cd /usr/local/src/clklog-1.5.0/clklog/clklog-ui
   npm ci
   ```

2. 修改生产环境接口配置文件 `public/config.js`（也可在打包后的 `dist/config.js` 中直接修改）：

   ```js
   window.globalConfig = {
     BASE_API: "/api",
     BASE_API_MANAGE: "/manage",
     BASE_API_AUTHMANAGE: "/manage",
     BASE_API_UPSAPI: "",
     clklog_api_timeout: 120,
     clklog_api_load_maxtime: 120,
     copyRight: "ClkLog",
     is_clklog_demo_environment: false,
     copyRightUrl: "https://clklog.com/#/introduce",
   };
   ```

   > 💡 推荐保持 `/api` 与 `/manage` 相对路径，由第 10 节的 Nginx 统一反向代理。
   >
   > 这样 IP、域名和 HTTPS 都可以访问。
   >
   > 前后端如果部署在不同域名，再改为 `"http://YOUR_DOMAIN/api"` 和 `"http://YOUR_DOMAIN/manage"`。

   *(可选)* 如需在本地通过 `npm run dev`（Vite 端口 `5173`）调试，可修改 `vite.config.ts` 顶部的 `proxyTarget` 地址后启动。

3. 编译打包并部署静态文件到 Nginx 默认目录：

   ```bash
   npm run build
   rm -rf /usr/share/nginx/html/*
   cp -r dist/* /usr/share/nginx/html/
   ```

---

## 8. 部署接收服务 clklog-receiver

ClkLog 数据接收服务，用于接收客户端通过神策 SDK 埋点采集的日志；快速模式写入 ClickHouse，标准模式写入 Kafka。

1. 创建工作目录并复制 jar、`iplib` 和 `project-setting.json`：

   ```bash
   mkdir -p /usr/local/services/clklog-receiver/log
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-receiver/target/clklog-receiver-1.3.1.jar /usr/local/services/clklog-receiver/clklog-receiver.jar
   cp -r /usr/local/src/clklog-1.5.0/clklog/clklog-receiver/iplib /usr/local/services/clklog-receiver/
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-receiver/project-setting.json /usr/local/services/clklog-receiver/
   chmod 500 /usr/local/services/clklog-receiver/clklog-receiver.jar
   ```

2. 创建配置文件 `/usr/local/services/clklog-receiver/application.yml`：

   > ⚠️ 请注意 `receiver.enable-simple-version` 参数：
   > - **快速模式**填 `true`（日志直接入 ClickHouse）；
   > - **标准模式**填 `false`（日志写入 Kafka，由 Flink 处理入库）。

   ```bash
   cat > /usr/local/services/clklog-receiver/application.yml <<'EOF'
   server:
     port: 8002
   logging:
     file:
       path: log
   spring:
     application.name: clklog-receiver
     redis:
       host: localhost
       port: 6379
       database: 0
       password:
     kafka:
       bootstrap-servers: localhost:9092
       producer:
         client-id: "clklog-producer-group"
         retries: 3
         topic: clklog
         acks: 0
         key-serializer: org.apache.kafka.common.serialization.StringSerializer
         value-serializer: org.apache.kafka.common.serialization.StringSerializer
         properties:
           linger:
             ms: 1000
       listener:
         ack-mode: MANUAL_IMMEDIATE
     datasource:
       clickhouse:
         jdbc-url: jdbc:clickhouse://localhost:8123/clklog
         username: default
         password: 123456
   receiver:
     thread-count: 2
     project-list: clklogapp
     resource-path:
     enable-simple-version: true
     access-control-allow-origin-patterns: "*"
     max-request-size: 2097152
     enable-check-project-token: false
     client-ip-region-expire-days: 7
   EOF
   ```

   > 若部署**标准模式**，请将上面配置文件中的 `enable-simple-version: true` 改为 `enable-simple-version: false`。

3. 创建 systemd 服务并启动：

   ```bash
   cat > /etc/systemd/system/clklog-receiver.service <<'EOF'
   [Unit]
   Description=clklog-receiver
   After=syslog.target network.target

   [Service]
   WorkingDirectory=/usr/local/services/clklog-receiver
   ExecStart=/usr/local/services/clklog-receiver/clklog-receiver.jar
   SuccessExitStatus=143
   Restart=on-failure
   RestartSec=10

   [Install]
   WantedBy=multi-user.target
   EOF

   systemctl daemon-reload
   systemctl enable --now clklog-receiver
   systemctl status clklog-receiver --no-pager
   ```

---

## 9. 部署处理服务 clklog-processing（仅标准模式需要）

ClkLog 数据处理服务，依托 Flink 消费 Kafka 数据并写入 ClickHouse。

> 如果选择**快速模式**（`enable-simple-version: true`），请跳过本节，直接执行第 10 节。

1. **配置 Flink 1.20.5 JDK 17 模块开放参数（必须，否则作业反复重启）**：

   Flink 1.20.5 运行在 JDK 17 上时，作业里的 Kryo 序列化需要开放 `java.base` 相关模块。

   否则会报 `InaccessibleObjectException`。

   在 Flink 安装目录末尾追加下面的配置，例如 `/usr/local/services/flink-1.20.5/conf/config.yaml`，然后重启 Flink 集群：

   ```yaml
   classloader:
     check-leaked-classloader: false
   env:
     java:
       opts:
         all: "--add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED"
   ```

   > ⚠️ `env.java.opts.all` 的值必须整体用英文双引号包起来。
   >
   > 建议同时保证 `taskmanager.numberOfTaskSlots` >= 4。
   >
   > 然后执行 `./bin/stop-cluster.sh && ./bin/start-cluster.sh`，让配置生效。

2. **展平 multi-release jar（关键步骤，不可省略）**：

   Flink 子类加载器不会解析 jar 里的 `META-INF/versions/`。

   提交前必须先执行展平脚本，否则作业连接 ClickHouse 时会报 `NoClassDefFoundError`：

   ```bash
   cd /usr/local/src/clklog-1.5.0/clklog
   python3 clklog-processing/scripts/flatten_mr_jar.py \
     clklog-processing/target/clklog-processing-1.3.1-jar-with-dependencies.jar
   ```

3. 创建工作目录并复制展平后的 jar、`iplib` 与 `project-setting.json`：

   ```bash
   mkdir -p /usr/local/services/clklog-processing/checkpoints
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-processing/target/clklog-processing-1.3.1-jar-with-dependencies.jar \
     /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
   cp -r /usr/local/src/clklog-1.5.0/clklog/clklog-processing/iplib /usr/local/services/clklog-processing/
   cp /usr/local/src/clklog-1.5.0/clklog/clklog-processing/project-setting.json /usr/local/services/clklog-processing/
   chmod 644 /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
   ```

4. 创建配置文件 `/usr/local/services/clklog-processing/config.properties`：

   ```bash
   cat > /usr/local/services/clklog-processing/config.properties <<'EOF'
   clickhouse.host=localhost:8123
   clickhouse.database=clklog
   clickhouse.username=default
   clickhouse.password=123456
   kafka.bootstrap.server=localhost:9092
   kafka.clklog-topic=clklog
   kafka.clklog-group-id=clklog-group
   flink.clklog-data-source-name=ClklogKafkaSource
   flink.checkpoint=file:///usr/local/services/clklog-processing/checkpoints
   flink.parallelism=1
   processing-file-location=/usr/local/services/clklog-processing
   redis.host=localhost
   redis.port=6379
   redis.password=
   redis.database=0
   redis.pool.max-active=3
   redis.pool.max-idle=3
   redis.pool.min-idle=0
   redis.pool.max-wait=-1
   EOF
   ```

5. 提交 Flink 作业（务必先 `cd` 进入 `/usr/local/services/clklog-processing` 目录）：

   ```bash
   cd /usr/local/services/clklog-processing
   /usr/local/services/flink-1.20.5/bin/flink run -d \
     -c com.zcunsoft.clklog.analysis.entry.JieXiJson \
     /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
   ```

   > 如需从历史 checkpoint 恢复任务，可追加 `-s file:///usr/local/services/clklog-processing/checkpoints/<job-id>/chk-<num>` 参数。

6. 验证 Flink 作业状态：

   ```bash
   /usr/local/services/flink-1.20.5/bin/flink list
   ```

   确认 `clklog-processing` 处于 `RUNNING` 状态。

---

## 10. 配置 Nginx 网关路由

1. 创建 Nginx 站点配置 `/etc/nginx/conf.d/clklog.conf`。

   如果系统自带的 `/etc/nginx/sites-enabled/default` 占用了 80 端口，先删掉或注释掉：

   ```bash
   rm -f /etc/nginx/sites-enabled/default
   cat > /etc/nginx/conf.d/clklog.conf <<'EOF'
   upstream clklog_api_server {
       server 127.0.0.1:8087;
   }

   upstream clklog_receiver_server {
       server 127.0.0.1:8002;
   }

   upstream clklog_manage_server {
       server 127.0.0.1:8091;
   }

   upstream clklog_flink_server {
       server 127.0.0.1:8081;
   }

   server {
       listen 80;
       listen [::]:80;
       server_name _;

       location / {
           root /usr/share/nginx/html;
           index index.html index.htm;
           try_files $uri $uri/ /index.html;
       }

       location /receiver/ {
           proxy_pass http://clklog_receiver_server/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }

       location /manage/ {
           proxy_pass http://clklog_manage_server/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }

       location /manage/v3/ {
           proxy_pass http://clklog_manage_server/manage/v3/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }

       location /api/ {
           proxy_pass http://clklog_api_server/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }

       location /api/v3/ {
           proxy_pass http://clklog_api_server/api/v3/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }

       # 仅标准模式需要；生产环境建议添加 IP 白名单或 Basic Auth 保护
       location /flink/ {
           proxy_pass http://clklog_flink_server/;
           proxy_set_header Host $host:$server_port;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }
   }
   EOF
   ```

2. 校验配置并重载 Nginx：

   ```bash
   nginx -t
   systemctl reload nginx
   ```

---

## 11. 部署验证与埋点接入

1. **检查服务运行状态**：

   ```bash
   systemctl status clklog-init clklog-manage clklog-api clklog-receiver nginx --no-pager
   ```

2. **验证功能访问地址**（将 `YOUR_DOMAIN` 替换为您的服务器 IP 或域名）：

   - **前端管理后台**：`http://YOUR_DOMAIN/`（预置账号：`admin`，密码：`clklog`）
   - **统计接口文档**：`http://YOUR_DOMAIN/api/doc.html`
   - **管理接口文档**：`http://YOUR_DOMAIN/manage/doc.html`
   - **埋点接收接口**：`http://YOUR_DOMAIN/receiver/api/gp`
   - **Flink 后台（仅标准模式）**：`http://YOUR_DOMAIN/flink/#/overview`

3. **埋点接入测试**：

   访问埋点测试地址确认接口返回成功：

   ```bash
   curl -i "http://YOUR_DOMAIN/receiver/api/gp?project=clklogapp&token=5388ed7459ba4c4cad0c8693fb85630a"
   ```

   SDK 埋点接入参考：[sdk-埋点集成参考](https://clklog.com/integration/reference.html)
