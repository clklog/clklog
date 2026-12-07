# ClkLog 源码安装应用部署说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-11-30 |

# 应用部署

## 1.准备 linux 服务器

以下配置以 `YOUR_DOMAIN` 指代您使用的域名或ip。

> ⚠️ **v1.5.0 起后端各服务（init / manage / api / receiver / processing）运行在 JDK 17 上**，请先按《环境准备说明》安装 JDK 17 与 Flink 1.20.5（含 JDK 17 模块开放配置），并使用 JDK 17 编译后端模块。processing 的编译依赖为 Flink **1.20.6**（pom 中 `flink.version`，Maven 自动解析），部署运行的 Flink 集群/镜像为 **1.20.5**（`flink:1.20.5-java17`）。

### 编译说明：新增公共模块 clklog-core（v1.5.0 变更）

v1.5.0 新增公共模块 `clklog-core`（`com.zcunsoft:clklog-core:1.0.0`），将原先在 receiver / processing 两边重复维护的实体（LogBean、PathRule、ProjectSetting、Region）与解析逻辑（ExtractUtil、CIDRUtils、ObjectMapperUtil、IOUtil）统一收口。**各模块的依赖关系如下**：

| 模块 | 依赖 clklog-core | 说明 |
| --- | --- | --- |
| clklog-receiver | ✅ 是 | 埋点数据解析逻辑（ExtractUtil 等）来自 core |
| clklog-processing | ✅ 是 | Flink 侧解析逻辑与 receiver 共用同一份 |
| clklog-manage | ✅ 是 | 共用 IOUtil 等工具类 |
| clklog-api | ❌ 否 | 本版本无代码变更，可独立编译 |
| clklog-init | ❌ 否 | 本版本无代码变更，可独立编译 |

**build 时的处理**：本仓库没有聚合 pom，各模块独立构建。依赖 `clklog-core` 的模块必须**先将其安装到本地 Maven 仓库**，否则编译报 `Could not find artifact com.zcunsoft:clklog-core:1.0.0`：

```bash
# 1. 先编译安装公共模块（仅首次构建，或 clklog-core 有变更时需要）
mvn -f clklog/clklog-core/pom.xml clean install

# 2. 再编译各服务模块（receiver / processing / manage 依赖第 1 步的产物）
mvn -f clklog/clklog-receiver/pom.xml clean package
mvn -f clklog/clklog-processing/pom.xml clean package
mvn -f clklog/clklog-api/pom.xml clean package        # api / init 不依赖 core，可独立编译
mvn -f clklog/clklog-manage/pom.xml clean package
mvn -f clklog/clklog-init/pom.xml clean package
```

**运行时无需单独部署 `clklog-core.jar`**：它只是编译期依赖，processing 的 `jar-with-dependencies` 与 receiver / manage 的 Spring Boot 可执行 jar 已将其内嵌，各服务的部署方式与之前版本一致。CI 流程同样在构建各服务前先执行 `mvn -f clklog/clklog-core/pom.xml clean install -DskipTests`，与上述顺序一致。

## 2.数据库初始化

1. 解压[docker安装镜像文件],根据镜像目录`clklog_dc_config\init\` 下的`mysql_clklog.sql`文件创建mysql实例schema和表。

```
mysql -u root -p < PATH_TO_SQL_FILE
```

2. 在kafka中创建队列clklog

  ```
  /usr/local/services/kafka_2.12-3.3.1/bin/kafka-topics.sh --create --bootstrap-server 127.0.0.1:9092 --replication-factor 1 --partitions 6 --topic clklog
  ```

<br>

## 3. 部署初始化服务 clklog-init

ClkLog初始化服务，用于clickhouse数据库初始化和定时脚本任务配置。

1. 编译应用程序

2. 上传程序文件
在目录`/usr/local/services/`中创建`clklog-init`目录并将文件包`clklog-init.jar`、配置文件`application.yml`以及源码中的`scripts文件夹`拷贝进去，代码如下：

  ```
  cd /usr/local/services/
  mkdir clklog-init
  
  # 为防止出现权限问题导致脚本不能执行，建议上传完脚本以后执行以下代码
  chmod 500 clklog-init.jar
  ```

3. 修改配置文件，设置$开头的变量
根据前面安装的组件配置，修改`application.yml`中`clickhouse`、`mysql`相关配置，代码如下

```
  server:
    port: 8001
  logging:
    file:
      path: log
  spring:
    application.name: clklog-init
    datasource:
  # clickhouse 配置
      clickhouse:
        jdbc-url: jdbc:clickhouse://$clickhouse_host:8123/default
        username: default
        password: 123456
  init:
    # clklog数据库名
      log-db: clklog
    # 是否启用计划执行
      quartz-enabled: true
    # 各脚本的cron配置，calc-in-order为false时有效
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
```

## 4.部署管理接口 clklog-manage

ClkLog管理接口，提供clklog-ui前端项目管理、账号管理及数据清洗过滤相关接口。

1. 编译应用程序（依赖公共模块 clklog-core，需先 `mvn install`，见第 1 节编译说明）
2. 上传程序文件
拷贝`clklog-manage.jar`包、源码里的`setting文件夹`和`application.yml`文件至`/usr/local/services/clklog-manage`目录：

  ```
  cd /usr/local/services
  mkdir /usr/local/services/clklog-manage
  chmod 500 clklog-manage.jar
  ```

3. 修改配置文件，设置$开头的变量
根据前面安装的组件配置，修改`application.yml`中的相关配置，代码如下：

  ```
  springdoc:
    swagger-ui:
      enabled: true
      tagsSorter: alpha
    api-docs:
      path: /api/manage/v3/api-docs
      enabled: true
    group-configs:
      - group: 'default'
        paths-to-match: '/**'
        packages-to-scan: com.zcunsoft.clklog.manage.controllers, com.zcunsoft.clklog.sysmgmt.controllers
  server:
    port: 8091
  spring:
    application.name: clklog-manage
    datasource:
      mysql:
        jdbc-url: jdbc:mysql://$mysql_host:3306/clklog?characterEncoding=UTF-8&useTimezone=true&serverTimezone=GMT%2B8
        username: $mysql_user
        password: $mysql_pass
        driver-class-name: com.mysql.cj.jdbc.Driver
      clickhouse:
        jdbc-url: jdbc:clickhouse://$clickhouse_host:8123/clklog
        username: $clickhouse_user
        password: $clickhouse_pass
        driver-class-name: com.clickhouse.jdbc.ClickHouseDriver
    jpa:
      show-sql: false

    redis:
      # 单机配置
      host: $redis_host
      port: 6379
      password: $redis_pass
    # 哨兵配置
    # sentinel:
    #  master: gct
    #  nodes: $node1:26379,$node2:26379,$node3:26379
  token:
    # 令牌自定义标识
    header: Authorization
    # 令牌密钥
    secret: c609737e578978eccc64cef4be680
    # 令牌有效期（默认30分钟）
    expireTime: 300
  logging:
    file:
      path: log
  clklog-common:
    access-control-allow-origin-patterns: "*"
    anonymous-method-list: /auth/login
  clklog-manage:
    log-store-path:
  ```

## 5. 部署统计接口 clklog-api

ClkLog统计接口，提供clklog-ui前端各维度数据查询统计分析接口。

1. 编译应用程序

2. 上传程序文件

   拷贝`clklog-api.jar`包和`application.yml`文件至`/usr/local/services/clklog-api`目录：

    ```
    cd /usr/local/services
    mkdir /usr/local/services/clklog-api
    chmod 500 clklog-api.jar
    ```

3. 修改配置文件

    根据前面安装的组件配置，修改`application.yml`中的相关配置，代码如下：

    ```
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
      datasource:
        clickhouse:
          jdbc-url: jdbc:clickhouse://localhost:8123/clklog
          username: default
          password: 123456
          driver-class-name: com.clickhouse.jdbc.ClickHouseDriver
          connection-timeout: 20000
          maximum-pool-size: 5
      redis:
        host: 10.10.220.37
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
      access-control-allow-origin: "*"
    clklog-api:
      # 默认前端埋点project默认名称，一般不用修改
      project-name: clklogapp    
    ```

4. 创建服务

    ```
    vim /etc/systemd/system/clklog-api.service
    ```

    内容如下：

    ```
    [Unit]
    Description=clklog-api
    After=syslog.target

    [Service]
    ExecStart=/usr/local/services/clklog-api/clklog-api.jar
    SuccessExitStatus=143

    [Install]
    WantedBy=multi-user.target
    ```

    更新服务

    ```
    systemctl daemon-reload
    ```

5. 启动应用程序

    ```
    systemctl start clklog-api
    ```

<br>

## 6. 统计后台前端展示 clklog-ui

ClkLog前端项目，**v1.5.0 起已重写为 Vue 3**（Vite 8 + TypeScript 6 + Element Plus + Pinia，原 Vue 2 + vue-cli/webpack4 方案废弃）。

> ⚠️ 构建环境要求：Node.js **`^22.18.0 || >=24.12.0`**（Vite 8 工具链要求）、npm >= 10；旧版所需的 `NODE_OPTIONS=--openssl-legacy-provider` 已不再需要。

1. 开发环境编译前端应用程序

    本地前端代码运行步骤参考：

    1）安装依赖

    ```
    npm ci
    ```

    2）修改相关配置

    ```
    # 本地环境接口服务代理配置修改
    # 修改 vite.config.ts 文件顶部 proxyTarget 的代理地址
    '/DEV-API' 的 'target' 为 clklog-api 接口地址 'http://YOUR_DOMAIN/api'
    '/DEV-API-MANAGE' 的 'target' 为 clklog-manage 接口地址 'http://YOUR_DOMAIN/manage'

    # 生产环境接口服务代理配置修改
    # 方式一、先修改 public/config.js 文件中配置，再发布

        BASE_API: "http://YOUR_DOMAIN/api"           // clklog-api 接口地址
        BASE_API_MANAGE: "http://YOUR_DOMAIN/manage" // clklog-manage 接口地址

        npm run build        # 先 type-check（vue-tsc）再 vite build

    # 方式二、发布后修改代理配置
        npm run build 

        dist/config.js
        BASE_API: "http://YOUR_DOMAIN/api"           // clklog-api 接口地址
        BASE_API_MANAGE: "http://YOUR_DOMAIN/manage" // clklog-manage 接口地址
    ```

    3）启动服务

    ```
    npm run dev        # Vite 开发服务，默认端口 5173
    ```

    4）浏览器访问

    接入埋点代码后，当统计后台前端展示页面能够正常显示统计相关数据，说明整个流程正常运行。

2. 打包

    ```
    npm run build        # 含 type-check（vue-tsc）；仅构建可用 npm run build-only
    ```

3. 部署

   将`dist`目录文件拷贝至web服务器（nginx或者apache或iis）。

4. 登录验证
   此时您可访问http://YOUR_DOMAIN/ ，验证部署成果。
   预置账号密码为 admin/clklog。

## 7.部署接收服务 clklog-receiver

ClkLog数据接收服务，用于接收客户端项目通过神策SDK埋点后采集的日志数据并存入kafka。

1. 编译应用程序（依赖公共模块 clklog-core，需先 `mvn install`，见第 1 节编译说明）

2. 上传程序文件

    在目录`/usr/local/services/`中创建`clklog-receiver`目录并将文件包`clklog-receiver.jar`、配置文件`application.yml`以及源码中的`iplib`文件夹和`project-setting.json`文件拷贝进去，代码如下：

    ```
    cd /usr/local/services/
    mkdir clklog-receiver

    # 为防止出现权限问题导致脚本不能执行，建议上传完脚本以后执行以下代码
    chmod 500 clklog-receiver.jar
    ```

3. 修改配置文件

    根据前面安装的组件配置，修改`application.yml`中`redis`、`kafka`相关配置，代码如下：

    ```
     spring:
      kafka:
        # bootstrap-servers的值根据kafka配置文件里的listeners的值进行配置。
        bootstrap-servers: localhost:9092
      redis:
        # 单机配置
        host: localhost
        port: 6379
        # password: 
        # 哨兵配置
        # sentinel:
        # master: gct
        # nodes: 10.100.2.1:26379,10.100.2.2:26379,10.100.2.3:26379
      kafka:
      bootstrap-servers: 10.10.220.188:9092
      producer: # 生产者
        client-id: "clklog-producer-group"
        retries: 3 # 设置大于 0 的值，则客户端会将发送失败的记录重新发送
        topic: clklog
        acks: 0
        key-serializer: org.apache.kafka.common.serialization.StringSerializer
        value-serializer: org.apache.kafka.common.serialization.StringSerializer
        properties:
        linger:
          ms: 1000
      listener:
        ack-mode: MANUAL_IMMEDIATE
    receiver: 
      # resource-path 默认为空，如果资源及配置文件(iplib,app-setting.json)不与jar同目录，则修改为它们的父路径，否则无需配置。
      resource-path:  
      # enable-simple-version 默认为false, 表示日志存入kafka，由flink处理后存入clickhouse；当值为true时，表示日志直接存入clickhouse，无需安装kafka和flink。配置修改后需重启clklog-receiver服务。
      enable-simple-version: false
      access-control-allow-origin-patterns: "*"
    ```

4. 创建服务

    ```
    vim /etc/systemd/system/clklog-receiver.service
    ```

    内容如下：

    ```
    [Unit]
    Description=clklog-receiver
    After=syslog.target

    [Service]
    ExecStart=/usr/local/services/clklog-receiver/clklog-receiver.jar
    SuccessExitStatus=143

    [Install]
    WantedBy=multi-user.target
    ```

    更新服务配置

    ```
    systemctl daemon-reload
    ```

5. 启动应用程序

    ```
    systemctl start clklog-receiver
    ```

## 8.部署处理服务 clklog-processing

ClkLog数据处理服务，依托flink，消费kafka数据并存入clickhouse。

1. 编译应用程序（依赖公共模块 clklog-core，需先 `mvn install`，见第 1 节编译说明；打包产物为 `jar-with-dependencies`，放入 Flink 前需展平 multi-release jar，见该节第 4 步说明）

2. 上传程序文件

    在目录`/usr/local/services/`中创建`clklog-processing`目录并将文件包`clklog-processing-jar-with-dependencies.jar`、 配置文件`config.properties`以及源码中的`iplib`文件夹和`project-setting.json`文件拷贝拷进去，代码如下：

    ```
    cd /usr/local/services/
    mkdir /usr/local/services/clklog-processing
   
    # 为防止出现权限问题导致脚本不能执行，建议上传完脚本以后执行以下代码
    chmod 500  clklog-processing-jar-with-dependencies.jar
    ```

3. 修改配置项

   ```

    vim config.properties

    # clickhouse 数据库连接配置
    clickhouse.host=localhost:8123
    clickhouse.database=clklog
    clickhouse.username=default
    clickhouse.password=123456

    # kafka 连接配置
    kafka.bootstrap.server=localhost:9092
    kafka.clklog-topic=clklog
    kafka.clklog-group-id=clklog-group
    
    # flink 配置
    flink.clklog-data-source-name=ClklogKafkaSource
    flink.checkpoint=file:///usr/local/services/clklog-processing/checkpoints
    flink.parallelism=1
    
    # processing-file-location 默认为空，如果资源及配置文件(iplib,app-setting.json)不与jar同目录，则修改为它们的父路径，否则无需配置
    processing-file-location=
    
    # redis 配置
    redis.host=localhost
    redis.port=6379
    redis.password=
    redis.database=0
    redis.pool.max-active=3
    redis.pool.max-idle=3
    redis.pool.min-idle=0
    redis.pool.max-wait=-1
    ```

4. 启动应用程序

    ```
    cd /usr/local/services/clklog-processing

   /usr/local/services/flink-1.20.5/bin/flink run [-s file: /usr/local/services/clklog-processing/checkpoints/41f3b324752da77ed7821033d45d1d2f/chk-2737882] -c com.zcunsoft.clklog.analysis.entry.JieXiJson /usr/local/services/clklog-processing/clklog-processing-jar-with-dependencies.jar
    ```

    其中 `-s` 参数为`checkpoint`位置。对于中断后再执行的任务，需要指定该参数，如不指定则从头开始消费`kafka`消息。

    > ⚠️ **v1.5.0 说明**：processing 基于 Flink 1.20.5 + JDK 17，提交作业前必须按《环境准备说明》在 Flink 配置（`conf/config.yaml`）中配置 `env.java.opts.all` 的 `--add-opens` 与 `classloader.check-leaked-classloader: false`，否则作业会因 Kryo 序列化报 `InaccessibleObjectException` 而反复重启。打包产物 `clklog-processing-jar-with-dependencies.jar` 在放入 Flink 前需执行源码中的 `clklog-processing/scripts/flatten_mr_jar.py` 展平 multi-release jar（Flink 子类加载器不解析 MR jar），CI 流程已自动处理，手工部署时请勿省略。

## 9. nginx 路由配置参考

1. 确认您使用的nginx捆绑了with-http_auth_request_module模组

    ```
    # 执行如下命令，确认输出包含 --with-http_auth_request_module

    nginx -V 2>&1 | grep -- 'http_auth_request_module'

    # 如果没有，请重新安装nginx

    ```

2. 创建配置文件，设置路由

    ```
    vim /etc/nginx/conf.d/clklog.conf
    ```

    内容如下，注意替换`YOUR_DOMAIN`为您为监控后台配置的域名：

    ```
    upstream clklog_api_server {
            server localhost:8087;
        }

    upstream clklog_receiver_server {
            server localhost:8002;
        }

    upstream clklog_flink_server{
            server localhost:8081;
    }
    upstream clklog_manage_server{
            server localhost:8091;
    }

    server {
        listen 80;
        listen [::]:80;
        server_name localhost YOUR_DOMAIN;

    location / {
                root   /usr/share/nginx/html;
                index  index.html index.htm;
                proxy_set_header Host $host;
                proxy_set_header X-Real-IP $remote_addr;
                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            }

    location /receiver/ {
                proxy_pass http://clklog_receiver_server/;
                proxy_set_header Host $host:$server_port;
                proxy_set_header X-Real-IP $remote_addr;
                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            }
    location /api/manage/ {
            proxy_pass http://clklog_manage_server/;
            proxy_set_header Host $host:$server_port;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }

    location /api/manage/v3/ {
            proxy_pass http://clklog_manage_server/manage/v3/;
            proxy_set_header Host $host:$server_port;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }

    location /api/ {
                proxy_pass http://clklog_api_server/;
                proxy_set_header Host $host:$server_port;
            }

    location /api/v3/ {
                proxy_pass http://clklog_api_server/api/v3/;
                proxy_set_header Host $host:$server_port;
                proxy_set_header X-Real-IP $remote_addr;
                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            }
    #因安全问题，建议限制flink后台访问
    location /clklog_flink/ {
                proxy_pass http://clklog_flink_server/;
                proxy_set_header Host $host:$server_port;
            }

    }

    ```

2. 重启nginx

    ```
    systemctl restart nginx
    ```

## 10. 部署环境验证

1. Flink后台地址

    ```
    http://YOUR_DOMAIN:8081/
    ```

2. 日志接收地址

    ```
    http://YOUR_DOMAIN/receiver/api/gp
    ```

3. 接口地址

    ```
    统计接口说明地址
    http://YOUR_DOMAIN/api/doc.html#/home

    管理接口说明地址
    http://YOUR_DOMAIN/api/manage/doc.html#/home

    ```

4. 前端地址
   clklog-ui用户名密码为 admin/clklog

    ```
    http://YOUR_DOMAIN/
    ```

## 10. sdk 埋点集成

   埋点代码接入方式参考：[sdk-埋点集成参考](https://clklog.com/#/integration/reference)
