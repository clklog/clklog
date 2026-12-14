# ClkLog 源码安装部署说明 —— 应用部署

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 2026-12-14 |

## 1. 部署前准备、编译与发布包

本文档以单台 Ubuntu 22.04 服务器为例，`YOUR_DOMAIN` 指代服务器 IP 或域名。

示例里的数据库密码使用默认值：ClickHouse `default` / `123456`，MySQL `root` / `123456`，Redis 无密码。

实际部署时请换成您自己的环境。

部署分为两个阶段，**服务器上不放源码，也不在服务器上编译**：

1. **编译机**（开发机或 CI 环境）：编译源码，制作发布包（第 1.3 节）。
2. **服务器**：上传并解压发布包（第 1.4 节），然后按第 2 节起的步骤部署。

请确认编译机和服务器都已按[环境准备](preparation.md)完成安装。

### 1.1 运行模式说明

- **快速模式**：`clklog-receiver` 将日志直接写入 ClickHouse，无需部署 Zookeeper、Kafka、Flink 与 `clklog-processing`。
- **标准模式**：`clklog-receiver` 将日志写入 Kafka，由 Flink 运行 `clklog-processing` 消费处理后写入 ClickHouse。

### 1.2 端口规划（单机部署）

为避免端口冲突，各服务规划端口如下：

| 服务 | 端口 | 说明 |
| --- | --- | --- |
| `clklog-init` | `8001` | ClickHouse 建库建表及定时统计计算 |
| `clklog-receiver` | `8002` | 埋点日志接收服务 |
| `clklog-api` | `8087` | 统计分析查询接口 |
| `clklog-manage` | `8091` | 项目、账号及过滤规则管理接口 |
| `Flink Web UI` | `8081` | 仅标准模式，Flink 控制台 |
| `Nginx` | `80` | 统一入口与前端静态资源服务 |

### 1.3 在编译机上编译并制作发布包

以下命令均在**编译机**上执行，起始目录为源码中的 `clklog` 目录（即聚合 `pom.xml` 所在目录）。

1. **编译后端**（确认 `java -version` 为 JDK 17）：

   ```bash
   mvn clean package -DskipTests
   ```

   后端由 `clklog/pom.xml` 聚合管理，公共模块 `clklog-core` 会自动打包进各服务的 jar，**无需单独部署 `clklog-core.jar`**。

2. **展平 `clklog-processing` 的 jar**（仅标准模式需要）：

   Flink 的类加载器不会解析 jar 里 `META-INF/versions/` 下的类，不展平的话，作业连接 ClickHouse 时会报 `NoClassDefFoundError`：

   ```bash
   python3 clklog-processing/scripts/flatten_mr_jar.py \
     clklog-processing/target/clklog-processing-*-jar-with-dependencies.jar
   ```

3. **编译前端**（确认 Node.js 满足 `^22.18.0 || >=24.12.0`）：

   ```bash
   cd clklog-ui
   npm ci
   npm run build
   cd ..
   ```

   前端接口地址等运行时配置在 `config.js` 中，部署到服务器后再修改（见第 6 节），编译时无需改动。

4. **制作发布包**（当前目录仍为源码中的 `clklog` 目录）：

   ```bash
   R=$(cd ../.. && pwd)/clklog-release      # 发布包目录，与源码目录同级
   rm -rf "$R"
   mkdir -p "$R"/init "$R"/manage "$R"/api "$R"/receiver "$R"/processing "$R"/sql

   cp clklog-init/scripts_init/mysql/mysql_clklog.sql  "$R"/sql/
   cp clklog-init/target/clklog-init-*.jar             "$R"/init/clklog-init.jar
   cp -r clklog-init/scripts                           "$R"/init/
   cp clklog-manage/target/clklog-manage-*.jar         "$R"/manage/clklog-manage.jar
   cp -r clklog-manage/setting                         "$R"/manage/
   cp clklog-api/target/clklog-api-*.jar               "$R"/api/clklog-api.jar
   cp -r clklog-api/sql                                "$R"/api/
   cp clklog-receiver/target/clklog-receiver-*.jar     "$R"/receiver/clklog-receiver.jar
   cp -r clklog-receiver/iplib                         "$R"/receiver/
   cp clklog-processing/target/clklog-processing-*-jar-with-dependencies.jar \
                                                       "$R"/processing/clklog-processing-jar-with-dependencies.jar
   cp -r clklog-processing/iplib                       "$R"/processing/
   cp -r clklog-ui/dist                                "$R"/ui

   cd "$R"/.. && tar -czf clklog-release.tar.gz clklog-release
   ```

   发布包中的文件名不带版本号，升级时直接按同名文件替换即可。结构如下：

   ```text
   clklog-release/
   ├── sql/mysql_clklog.sql          # MySQL 建库建表脚本
   ├── init/                         # clklog-init.jar + scripts/（ClickHouse 建表与统计 SQL）
   ├── manage/                       # clklog-manage.jar + setting/（国家、城市中英文对照表）
   ├── api/                          # clklog-api.jar + sql/（今日流量预测查询语句）
   ├── receiver/                     # clklog-receiver.jar + iplib/（IP 地址库）
   ├── processing/                   # 已展平的 Flink 作业 jar + iplib/（仅标准模式使用）
   └── ui/                           # 前端静态文件
   ```

### 1.4 上传发布包到服务器

将编译机上生成的 `clklog-release.tar.gz` 上传到服务器任意目录（如 `/usr/local/src`）并解压，得到 `clklog-release` 目录。

后文所说的"发布包中的 xxx"，均指该目录下的对应文件。所有服务部署完成后，可以删除该目录和压缩包。

---

## 2. 数据库与消息队列初始化

### 2.1 初始化 MySQL

在发布包的 `sql` 目录下执行建库建表脚本 `mysql_clklog.sql`（会自动创建 `clklog` 数据库、数据表、默认管理员账号 `admin`/`clklog` 以及默认项目 `clklogapp`）：

```bash
mysql -u root -p123456 < mysql_clklog.sql
```

验证表是否导入成功：

```bash
mysql -u root -p123456 -e "USE clklog; SHOW TABLES;"
```

### 2.2 创建 Kafka Topic（仅标准模式需要）

```bash
/usr/local/services/kafka_2.13-3.6.2/bin/kafka-topics.sh \
  --create --if-not-exists \
  --bootstrap-server 127.0.0.1:9092 \
  --replication-factor 1 \
  --partitions 6 \
  --topic clklog
```

---

## 3. 部署初始化服务 clklog-init（必须最先启动）

ClkLog 初始化服务，用于 ClickHouse 数据库初始化和定时脚本任务配置。

1. **上传程序文件**

   在 `/usr/local/services/` 中创建 `clklog-init` 目录，将发布包 `init` 目录下的 `clklog-init.jar` 和 `scripts` 文件夹拷贝进去，并为 jar 添加执行权限：

   ```bash
   chmod 500 /usr/local/services/clklog-init/clklog-init.jar
   ```

2. **创建配置文件**

   在 `clklog-init` 目录下创建 `application.yml`，内容如下。请按实际环境修改 ClickHouse 的地址、用户名和密码：

   ```yaml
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
       bot_overview_bydate: '0 */1 * * * ?'
       bot_category_summary_bydate: '0 */1 * * * ?'
       bot_area_bydate: '0 */1 * * * ?'
       bot_engine_page_summary_bydate: '0 */1 * * * ?'
       bot_engine_page_detail_bydate: '0 */1 * * * ?'
       bot_ip_detail_bydate: '0 */1 * * * ?'
       bot_ai_page_summary_bydate: '0 */1 * * * ?'
       bot_ai_page_detail_bydate: '0 */1 * * * ?'
   ```

   > `jdbc-url` 连接的是 `default` 库，服务启动后会自动创建 `log-db` 指定的 `clklog` 库及其数据表。`quartz` 下是各统计任务的执行周期（Cron 表达式），默认每分钟执行一次。最后 8 项是机器人分析的按日汇总。漏掉时，机器人明细仍会入库，但「机器人分析」页面的汇总一直为空。发布包里的 `scripts` 必须包含 `init.sql` 和对应的 `bot_*.sql`，程序从本服务的工作目录读取这些文件。

3. **创建服务**

   创建 `/etc/systemd/system/clklog-init.service`，内容如下：

   ```ini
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
   ```

   > ⚠️ `WorkingDirectory` 必须设置为程序所在目录，程序会从该目录读取 `application.yml` 和 `scripts`。后面各服务同理。

4. **启动服务**

   ```bash
   systemctl daemon-reload
   systemctl enable --now clklog-init
   ```

5. **验证**

   等待约 15 秒，确认 ClickHouse 中已自动创建 `clklog` 库和数据表：

   ```bash
   clickhouse-client -u default --password 123456 -q "SHOW TABLES FROM clklog"
   ```

   能看到 `log_analysis`、`log_analysis_bot` 以及 `bot_overview_bydate` 等 `bot_` 开头的表，即说明初始化成功。如果为空或没有 `log_analysis_bot`，可查看 `/usr/local/services/clklog-init/log/` 下的日志，或执行 `journalctl -u clklog-init -n 50`。确认该表存在后，再部署第 7 节的接收服务和第 8 节的 Flink 作业。

---

## 4. 部署管理接口 clklog-manage

ClkLog 管理接口，提供 clklog-ui 前端的项目管理、账号管理及数据清洗过滤接口。

1. **上传程序文件**

   在 `/usr/local/services/` 中创建 `clklog-manage` 目录，将发布包 `manage` 目录下的 `clklog-manage.jar` 和 `setting` 文件夹拷贝进去，并为 jar 添加执行权限：

   ```bash
   chmod 500 /usr/local/services/clklog-manage/clklog-manage.jar
   ```

2. **创建配置文件**

   在 `clklog-manage` 目录下创建 `application.yml`，内容如下。请按实际环境修改 MySQL、ClickHouse、Redis 的连接信息，以及 `token.secret`：

   ```yaml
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
   ```

   > ⚠️ `token.secret` 必须与 `clklog-api` 的 `token.secret` 完全一致，否则登录后统计查询接口会鉴权失败。生产环境请换成自己的随机字符串。

3. **创建服务**

   创建 `/etc/systemd/system/clklog-manage.service`，内容如下：

   ```ini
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
   ```

4. **启动服务**

   ```bash
   systemctl daemon-reload
   systemctl enable --now clklog-manage
   ```

5. **验证**

   ```bash
   systemctl status clklog-manage --no-pager
   ```

   状态为 `active (running)` 即启动成功。如有异常，可查看 `/usr/local/services/clklog-manage/log/` 下的日志。

---

## 5. 部署统计接口 clklog-api

ClkLog 统计接口，提供 clklog-ui 前端各维度数据的查询与统计分析接口。

1. **上传程序文件**

   在 `/usr/local/services/` 中创建 `clklog-api` 目录，将发布包 `api` 目录下的 `clklog-api.jar` 和 `sql` 文件夹拷贝进去，并为 jar 添加执行权限：

   ```bash
   chmod 500 /usr/local/services/clklog-api/clklog-api.jar
   ```

   > ⚠️ `sql` 文件夹不能漏。查询今日流量趋势时，接口会读取其中的 `trend_prediction_for_in_dates.sql` 计算预测值，缺少该文件会导致接口报错。

2. **创建配置文件**

   在 `clklog-api` 目录下创建 `application.yml`，内容如下。请按实际环境修改 ClickHouse、Redis 的连接信息，`token.secret` 与 `clklog-manage` 保持一致：

   ```yaml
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
   ```

   > `clklog-api.project-name` 是默认项目名称，查询请求未指定项目时使用该值。

3. **创建服务**

   创建 `/etc/systemd/system/clklog-api.service`，内容如下：

   ```ini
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
   ```

4. **启动服务**

   ```bash
   systemctl daemon-reload
   systemctl enable --now clklog-api
   ```

5. **验证**

   ```bash
   systemctl status clklog-api --no-pager
   ```

   状态为 `active (running)` 即启动成功。如有异常，可查看 `/usr/local/services/clklog-api/log/` 下的日志。

---

## 6. 部署前端 clklog-ui

ClkLog 前端项目，用于统计分析展示和系统相关功能配置。前端已在编译机上打包（第 1.3 节第 3 步），服务器只需部署静态文件，无需安装 Node.js。

1. **上传程序文件**

   清空 Nginx 默认目录 `/usr/share/nginx/html`，将发布包 `ui` 目录下的全部文件拷贝进去。

2. **修改配置文件**

   修改 `/usr/share/nginx/html/config.js`，内容如下：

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

   > ⚠️ `config.js` 的默认值是演示环境配置：`is_clklog_demo_environment: true`，`BASE_API` 等为 `http://YOUR_DOMAIN/...` 占位地址。生产部署请务必按上面的示例修改，尤其要把 `is_clklog_demo_environment` 改为 `false`。

   > 💡 推荐保持 `/api` 与 `/manage` 相对路径，由第 9 节的 Nginx 统一反向代理，这样通过 IP、域名和 HTTPS 都可以访问。前后端部署在不同域名时，再改为 `"http://YOUR_DOMAIN/api"` 和 `"http://YOUR_DOMAIN/manage"`。
   >
   > `config.js` 由浏览器在页面加载时读取，修改后无需重新编译；如果页面没有变化，请强制刷新（`Ctrl+F5`）。

前端在第 9 节配置好 Nginx 后即可访问。

---

## 7. 部署接收服务 clklog-receiver

ClkLog 数据接收服务，用于接收客户端通过神策 SDK 埋点采集的日志；快速模式写入 ClickHouse，标准模式写入 Kafka。

1. **上传程序文件**

   在 `/usr/local/services/` 中创建 `clklog-receiver` 目录，将发布包 `receiver` 目录下的 `clklog-receiver.jar` 和 `iplib` 文件夹拷贝进去，并为 jar 添加执行权限：

   ```bash
   chmod 500 /usr/local/services/clklog-receiver/clklog-receiver.jar
   ```

2. **创建配置文件**

   在 `clklog-receiver` 目录下创建 `application.yml`，内容如下。请按实际环境修改 Redis、Kafka、ClickHouse 的连接信息：

   ```yaml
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
   ```

   > ⚠️ `receiver.enable-simple-version` 决定运行模式：
   > - **快速模式**填 `true`：日志直接写入 ClickHouse，Kafka 配置不会用到；
   > - **标准模式**填 `false`：日志写入 Kafka，由 Flink 处理后入库，ClickHouse 配置不会用到。

3. **创建服务**

   创建 `/etc/systemd/system/clklog-receiver.service`，内容如下：

   ```ini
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
   ```

4. **启动服务**

   快速模式启动时会检查 `log_analysis_bot`。请先完成第 3 节，并确认该表已经存在，再启动本服务。

   ```bash
   systemctl daemon-reload
   systemctl enable --now clklog-receiver
   ```

5. **验证**

   ```bash
   systemctl status clklog-receiver --no-pager
   ```

   状态为 `active (running)` 即启动成功。如有异常，可查看 `/usr/local/services/clklog-receiver/log/` 下的日志。

---

## 8. 部署处理服务 clklog-processing（仅标准模式需要）

ClkLog 数据处理服务，依托 Flink 消费 Kafka 数据并写入 ClickHouse。

> 如果选择**快速模式**（`enable-simple-version: true`），请跳过本节，直接执行第 9 节。

1. **配置 Flink**

   Flink 1.20.5 运行在 JDK 17 上时，作业里的 Kryo 序列化需要开放 `java.base` 相关模块，否则会报 `InaccessibleObjectException`，作业反复重启。

   先查看 Flink 配置文件 `/usr/local/services/flink-1.20.5/conf/config.yaml` 中是否已有 `env` 和 `classloader` 配置：

   ```bash
   grep -nE -A4 '^(env|classloader)' /usr/local/services/flink-1.20.5/conf/config.yaml
   ```

   修改该文件，确保最终包含以下内容：

   ```yaml
   classloader:
     check-leaked-classloader: false
   env:
     java:
       opts:
         all: "<原有参数> --add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED"
   ```

   > ⚠️ **不要在文件末尾直接追加第二个 `env:` 块。** Flink 1.20 自带的 `config.yaml` 一般已包含 `env.java.opts.all`，里面有 Flink 运行 JDK 17 所需的参数。再追加一个同名的顶层键，会导致 YAML 重复键解析报错，或覆盖默认参数。
   >
   > - 如果已存在：保留原有参数，只把上面列出的参数中缺少的部分补到原值后面。
   > - 如果不存在：按上面的格式新增，并去掉 `<原有参数>` 占位符。
   > - `classloader` 同理：已存在就只补充 `check-leaked-classloader: false` 子项。
   > - `env.java.opts.all` 的值必须整体用英文双引号包起来。
   > - 若沿用旧版 `conf/flink-conf.yaml`，请改用单行无引号格式：`env.java.opts.all: --add-opens=...`。
   >
   > 建议同时保证 `taskmanager.numberOfTaskSlots` >= 4。配置在第 4 步重启 Flink 集群后生效。

2. **上传程序文件**

   在 `/usr/local/services/` 中创建 `clklog-processing` 目录及其下的 `checkpoints` 目录，将发布包 `processing` 目录下的 `clklog-processing-jar-with-dependencies.jar` 和 `iplib` 文件夹拷贝进去，并确保 jar 可读：

   ```bash
   chmod 644 /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
   ```

   > 发布包中的 jar 已在编译机上展平（第 1.3 节第 2 步）。如果跳过了展平，作业连接 ClickHouse 时会报 `NoClassDefFoundError`。

3. **创建配置文件**

   在 `clklog-processing` 目录下创建 `config.properties`，内容如下。请按实际环境修改 ClickHouse、Kafka、Redis 的连接信息：

   ```properties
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
   ```

   > `flink.checkpoint` 是作业状态的保存目录；`processing-file-location` 是 `iplib` 所在的目录。

4. **启动应用程序**

   提交作业前确认第 3 节已经建好 `log_analysis_bot`。表不存在时，作业会在连接 ClickHouse 后失败。

   进入 `clklog-processing` 目录，重启 Flink 集群，然后提交作业：

   ```bash
   cd /usr/local/services/clklog-processing
   /usr/local/services/flink-1.20.5/bin/stop-cluster.sh
   /usr/local/services/flink-1.20.5/bin/start-cluster.sh

   /usr/local/services/flink-1.20.5/bin/flink run -d \
     -c com.zcunsoft.clklog.analysis.entry.JieXiJson \
     /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
   ```

   > ⚠️ **启动 Flink 集群**和**提交作业**都必须在 `clklog-processing` 目录下执行。作业运行时会从 TaskManager 进程的工作目录读取 `config.properties`，在其他目录启动会因找不到配置文件而反复重启。以后通过 systemd 等方式托管 Flink 时，也要把工作目录设置为该目录。
 

5. **验证**

   ```bash
   /usr/local/services/flink-1.20.5/bin/flink list
   ```

   确认 `clklog-processing` 作业处于 `RUNNING` 状态。

---

## 9. 配置 Nginx 网关路由

Nginx 作为统一入口，托管前端静态文件，并把 `/api`、`/manage`、`/receiver`、`/flink` 转发到对应的后端服务。

1. **停用默认站点**

   Nginx 自带的默认站点也监听 80 端口，会和本站点冲突，需要先停用：

   - Ubuntu 系统源安装的 Nginx：默认站点是 `/etc/nginx/sites-enabled/default`；
   - nginx.org 官方源安装的 Nginx（1.30.8 一般通过官方源安装）：默认站点是 `/etc/nginx/conf.d/default.conf`。

   ```bash
   rm -f /etc/nginx/sites-enabled/default
   [ -f /etc/nginx/conf.d/default.conf ] && mv /etc/nginx/conf.d/default.conf /etc/nginx/conf.d/default.conf.bak
   ```

2. **创建配置文件**

   在 `/etc/nginx/conf.d/` 下创建 `clklog.conf`，内容如下。`upstream` 中的端口需与各服务 `application.yml` 中的 `server.port` 一致：

   ```nginx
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
   ```

   > `/api/v3/`、`/manage/v3/` 用于接口文档（`doc.html`）加载接口定义，不能省略。

3. **启动服务**

   校验配置后重载 Nginx：

   ```bash
   nginx -t
   systemctl reload nginx
   ```

   > 如果 Nginx 尚未运行，`reload` 会失败，请改用 `systemctl enable --now nginx` 启动。

4. **验证**

   ```bash
   curl -I http://localhost/
   ```

   返回 `HTTP/1.1 200 OK` 即说明前端静态文件已可访问。

---

## 10. 部署验证与埋点接入

以下地址中的 `YOUR_DOMAIN` 请替换为服务器 IP 或域名。

1. **检查服务状态**

   ```bash
   systemctl status clklog-init clklog-manage clklog-api clklog-receiver nginx --no-pager
   ```

   所有服务均为 `active (running)` 即正常。标准模式另按第 8 节第 5 步确认 Flink 作业处于 `RUNNING` 状态。

2. **访问前端**

   浏览器打开 `http://YOUR_DOMAIN/`，使用预置账号 `admin`、密码 `clklog` 登录。首次登录后请及时修改密码。侧边栏应有「机器人分析」。

3. **访问接口文档**

   - 统计接口文档：`http://YOUR_DOMAIN/api/doc.html`
   - 管理接口文档：`http://YOUR_DOMAIN/manage/doc.html`

4. **测试埋点接收**

   ```bash
   curl -i "http://YOUR_DOMAIN/receiver/api/gp?project=clklogapp&token=5388ed7459ba4c4cad0c8693fb85630a"
   ```

   返回 HTTP `200` 即说明接收服务可正常访问。

5. **访问 Flink 后台**（仅标准模式）

   浏览器打开 `http://YOUR_DOMAIN/flink/#/overview`，确认 `clklog-processing` 作业处于 `RUNNING` 状态。

6. **接入埋点**

   参考 [SDK 埋点集成参考](https://clklog.com/integration/reference.html)，在网站或 App 中集成 SDK 并上报数据。
