# ClkLog v1.4.1 → v1.5.0 升级操作手册

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-10 |
| **升级前版本号** | v1.4.1    |

本文是升级操作步骤。v1.5.0 具体改了哪些内容，请参阅[版本变更说明](change.md)。

## 升级前必读

> ⚠️ 1. **必须更新 `.env` 中的版本号** 为 `CLKLOG_VER=v1.5.0`（若从更早版本升级且缺少该行，需手动补全）。
>
>    漏掉或置空会导致镜像 tag 为空（如 `.../clklog/ui:`），启动报 `invalid reference format`。
>
> ⚠️ 2. **标准模式必须使用 v1.5.0 的编排文件**。
>
>    `docker-compose-clklog-full.yml` 中 `jobmanager` / `taskmanager` 新增了 JDK 17 模块开放与类加载器配置。只改镜像 tag、不换编排文件，会导致 Flink 作业反复重启（详见文末常见问题）。
>
> ⚠️ 3. **不要用新包里的 `.env` 和 `clklog_dc_config/` 覆盖现有文件**，否则数据库密码、密钥等自定义配置会被重置。
>
> ⚠️ 4. **标准模式升级后，Flink 作业会尝试从 v1.4.1 的 checkpoint 恢复**，存在兼容性风险，请务必阅读第 5.1 节。

MySQL 与 ClickHouse 数据库结构均无变更，升级无需执行任何建表或改表语句。

## 升级流程总览

| 步骤 | 操作 | 快速模式 | 标准模式 |
| --- | --- | :---: | :---: |
| 1 | 备份编排文件与配置 | ✓ | ✓ |
| 2 | 停止服务（标准模式先排空 Kafka 积压） | ✓ | ✓ |
| 3 | 替换编排文件 | ✓ | ✓ |
| 4 | 更新 `.env` 版本号 | ✓ | ✓ |
| 5 | 拉取镜像并启动 | ✓ | ✓ |
| 5.1 | 检查 Flink 作业状态恢复 | — | ✓ |
| 6 | 验证 | ✓ | ✓ |

- 源码部署的用户，请直接看[源码部署](#源码部署)一节。
- 升级失败需要回退时，请看[回滚](#回滚)一节。

## 升级步骤（Docker 部署）

以下以**快速模式**（`docker-compose-clklog-simple.yml`）为例。

**标准模式**把命令里的文件名换成 `docker-compose-clklog-full.yml`。

默认在现有 `clklog-docker-compose` 部署目录内执行。

### 1. 备份

```bash
cd ..
tar -czf clklog-compose-1.4.1.bak.tar.gz --exclude='clklog_dc_data' clklog-docker-compose
cd clklog-docker-compose
```

### 2. 停止服务

**标准模式**建议先停止数据接收，等 Flink 消费完 Kafka 中的积压数据后再整体停止，以降低第 5.1 节中状态恢复失败的风险（停止接收期间新上报的数据不会被接收，请选择业务低峰期操作）：

```bash
docker compose -f docker-compose-clklog-full.yml stop clklog-receiver
# 查看消费积压：LAG 列全部为 0 后，再等待约 1 分钟（让 Flink 完成一次 checkpoint）
docker compose -f docker-compose-clklog-full.yml exec kafka \
  kafka-consumer-groups.sh --bootstrap-server localhost:9092 --describe --group clklog-group
```

停止全部服务：

```bash
docker compose -f docker-compose-clklog-simple.yml down
```

> ⚠️ 不要加 `-v` 参数（会删除数据卷）。`clklog_dc_data` 目录全程不可删除。

### 3. 替换编排文件（保留现有 `.env` 与 `clklog_dc_config/`）

将 v1.5.0 部署包下载到服务器后（下面以 `/path/to/clklog-docker-compose-v1.5.0.tar.gz` 表示其路径），执行：

```bash
rm -rf /tmp/clklog-docker-compose
tar -zxvf /path/to/clklog-docker-compose-v1.5.0.tar.gz -C /tmp
PKG=/tmp/clklog-docker-compose

cp -f $PKG/docker-compose-clklog-*.yml .
cp -f $PKG/clklog_init.sh .
```

> ⚠️ **不要复制新包里的 `.env` 和 `clklog_dc_config/`。**
>
> 两个版本的 `clklog_dc_config/` 内容完全一致，无需替换。如果复制，会覆盖您自定义过的配置，例如 ClickHouse 密码（`clickhouse/users.d/default-password.xml`）、Flink 作业配置（`processing/config.properties`）和前端接口地址（`ui/config.js`）。
>
> 💡 标准模式必须执行本步骤替换 `docker-compose-clklog-full.yml`，以生效 Flink 1.20.5 + JDK 17 所需的 `FLINK_PROPERTIES` 配置。

### 4. 更新版本号（关键）

```bash
grep -q '^CLKLOG_VER=' .env && sed -i 's/^CLKLOG_VER=.*/CLKLOG_VER=v1.5.0/' .env || sed -i '/^PROJECT_NAME=/a CLKLOG_VER=v1.5.0' .env
grep '^CLKLOG_VER=' .env          # 必须输出 CLKLOG_VER=v1.5.0
```

### 5. 拉取镜像并启动

```bash
docker compose -f docker-compose-clklog-simple.yml pull
docker compose -f docker-compose-clklog-simple.yml up -d
```

#### 5.1 标准模式：Flink 作业状态恢复

`jobmanager` 容器（使用 `processing` 镜像）启动时，会自动查找 `clklog_dc_data/processing/checkpoints/<PROCESSING_JOB_ID>/` 下最新的 `chk-*`，并从中恢复作业状态。

升级后，这些 checkpoint 仍是 v1.4.1（Flink 1.16）生成的，存在以下兼容性风险：

- Flink 官方只保证 **savepoint** 跨版本兼容，不保证 **checkpoint**。
- v1.5.0 中 `LogBean` 已迁移到 `clklog-core`，包名发生变化。如果窗口状态里还有未写出的数据，可能无法反序列化。按第 2 步先排空积压，可以降低这一风险。

启动后请观察 `jobmanager` 日志：

```bash
docker compose -f docker-compose-clklog-full.yml logs -f --tail=200 jobmanager
```

如果出现状态恢复失败（例如 `ClassNotFoundException`、`Failed to restore`、`StateMigrationException`），并且 `jobmanager` 容器退出（编排中未配置 `restart` 策略，`ps -a` 显示为 `Exited`）或作业反复重启，请将旧 checkpoint 移走后重新启动：

```bash
docker compose -f docker-compose-clklog-full.yml down
sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.4.1.bak
sudo bash clklog_init.sh     # 重新创建 checkpoints 目录并设置权限
docker compose -f docker-compose-clklog-full.yml up -d
```

> ⚠️ 不带 checkpoint 启动时，作业会从 Kafka `clklog` topic 中**最早保留的消息**开始重新消费（代码使用 `OffsetsInitializer.earliest()`）。Kafka 保留期内的历史消息会再次写入 ClickHouse，导致统计数据重复。
>
> 如需避免重复，请在移走 checkpoint 前确认积压已清零，并评估是否清理 `clklog` topic 中已消费的历史消息（例如删除并重建 topic）。此操作不可逆，建议先在测试环境演练。

### 6. 验证

```bash
docker compose -f docker-compose-clklog-simple.yml config | grep 'image:'
```

确认业务镜像 tag 全部为 `v1.5.0`，gateway 为 `1.30.8`。

快速模式输出如下（含 include 进来的 clickhouse、mysql、redis 基础服务，这三个镜像版本与 v1.4.1 相同）：

```text
image: registry.cn-shanghai.aliyuncs.com/clklog/clickhouse_clickhouse-server:23.2.1
image: registry.cn-shanghai.aliyuncs.com/clklog/api:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/init:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/manage:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/receiver:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/ui:v1.5.0
image: registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8
image: registry.cn-shanghai.aliyuncs.com/clklog/mysql:8.4
image: registry.cn-shanghai.aliyuncs.com/clklog/redis:7.0
```

标准模式还会额外包含：

- `processing:v1.5.0`，`jobmanager` 与 `taskmanager` 各一行
- `bitnami_kafka:3.6.2`，`kafka` 与 `init-kafka` 各一行
- `bitnami_zookeeper:3.9.2`

随后执行 `docker compose -f <编排文件> ps -a`，检查所有容器状态均为 `Up`（或 `healthy`）。标准模式中，一次性初始化容器 `init-kafka` 显示为 `Exited (0)` 属于正常现象。

登录前端，确认菜单、图表、项目切换和历史统计数据正常。

**标准模式**再打开 Flink 控制台（`http://YOUR_DOMAIN/flink/#/overview`），确认 `clklog-processing` 作业处于 `RUNNING`。

## 源码部署

源码部署与新装一致：在**编译机**上编译并制作发布包，上传到服务器后替换，**服务器上不放源码、不编译**。

0. **升级前备份**
   - 备份各服务目录（如 `/usr/local/services/clklog-*`，含旧 jar、`application.yml` 与 `config.properties`）。
   - 备份前端静态目录（如 `/usr/share/nginx/html`），**尤其是其中的 `config.js`**，后面重新部署前端时要用。
   - 保留 JDK 8 与 Flink 1.16 的安装目录，回滚时使用。

1. **准备环境**（详见[环境准备](../docs/preparation.md)）
   - 编译机：JDK 17、Maven 3.6+、Node.js `^22.18.0 || >=24.12.0`（npm >= 10）；标准模式另需 Python 3。不再需要旧版的 `NODE_OPTIONS=--openssl-legacy-provider`。
   - 服务器：JDK 17；标准模式另需 Flink 1.20.5。服务器不需要 Maven、Node.js、Python。

2. **在编译机上制作发布包并上传**
   - 按[应用部署](../docs/deployment.md)第 1.3、1.4 节编译后端和前端、展平 `clklog-processing` 的 jar，打包后上传到服务器并解压，得到 `clklog-release` 发布包目录。

3. **替换后端服务**
   - 用发布包中的 jar 替换 `clklog-api`、`clklog-init`、`clklog-manage`、`clklog-receiver` 的旧 jar，把服务改为 JDK 17 运行后重启。
   - 各服务的 `application.yml` 可以沿用，无需修改；**无需单独部署 `clklog-core.jar`**。
   - 确认 `clklog-api` 工作目录下有 `sql/trend_prediction_for_in_dates.sql`，没有则从发布包的 `api/sql` 复制（缺少时今日流量趋势接口会报错）。

4. **Flink 升级与数据处理任务（仅标准模式）**
   - 将 Flink 升级至 **1.20.5**（`flink-1.20.5-bin-scala_2.12.tgz`）。
   - 在 Flink `conf/config.yaml` 中设置 `classloader.check-leaked-classloader: false`，并检查 `env.java.opts.all` 是否包含 JDK 17 模块开放参数。
     Flink 1.20 自带的 `config.yaml` 一般已有 `env.java.opts.all` 配置项，请在原值基础上补充缺少的参数，**不要在文件末尾再追加一个 `env:` 块**，以免产生 YAML 重复键或覆盖默认参数。
     具体操作见[应用部署](../docs/deployment.md)第 8 节。
   - 用发布包中已展平的 `processing/clklog-processing-jar-with-dependencies.jar` 替换旧 jar，`config.properties` 可以沿用。
   - TaskManager 运行作业时会从**自身工作目录**读取 `config.properties`。请在 `clklog-processing` 工作目录内重启 Flink 集群，再使用 `/usr/local/services/flink-1.20.5/bin/flink run` 提交作业，详见[应用部署](../docs/deployment.md)第 8 节。
   - 作业状态恢复的处理方式与 Docker 部署一致，原因和风险见升级步骤 5.1：
     1. 升级前先停止 `clklog-receiver`，等 Kafka 消费积压清零后，再停止旧作业。
     2. 新作业提交时先尝试用 `-s` 指定 v1.4.1 最新的 checkpoint 恢复（`-s file:///usr/local/services/clklog-processing/checkpoints/<旧job-id>/chk-<num>`）。
     3. 如果恢复失败（作业无法启动，日志报状态恢复相关错误），去掉 `-s` 重新提交。此时作业会从 Kafka 最早保留的消息开始重新消费，可能导致数据重复。

5. **替换前端**
   - 清空 `/usr/share/nginx/html`，拷贝发布包 `ui` 目录下的全部文件至该目录，然后**用升级前备份的 `config.js` 覆盖** `/usr/share/nginx/html/config.js`，恢复原有的接口地址配置。
     > ⚠️ 发布包里 `config.js` 的默认值是演示配置：接口地址为 `http://YOUR_DOMAIN/...` 占位符，且 `is_clklog_demo_environment: true`。直接使用会导致前端无法访问接口。
     >
     > 旧版 `config.js` 只有 `BASE_API`、`BASE_API_MANAGE` 两项，可以直接沿用；如需保持 120 秒的接口超时，可补充 `clklog_api_timeout: 120`。

## 回滚

在 `clklog-docker-compose` 目录内执行（标准模式请将文件名替换为 `docker-compose-clklog-full.yml`）：

```bash
docker compose -f docker-compose-clklog-simple.yml down

cd ..
# 直接覆盖解压：恢复 v1.4.1 的编排文件、.env、clklog_init.sh 与 clklog_dc_config/，不会触碰 clklog_dc_data/
tar -xzf clklog-compose-1.4.1.bak.tar.gz

cd clklog-docker-compose
grep '^CLKLOG_VER=' .env          # 应输出 CLKLOG_VER=v1.4.1

# 仅标准模式：v1.5.0 期间生成的 checkpoint 来自 Flink 1.20，v1.4.1（Flink 1.16）无法恢复，启动前先移走并重建目录
# sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.5.0.bak
# sudo bash clklog_init.sh

docker compose -f docker-compose-clklog-simple.yml up -d
```

> ⚠️ **不要删除 `clklog-docker-compose` 目录后再解压。** 数据目录 `clklog_dc_data/` 位于该目录内，而且没有包含在备份包中，删除后数据将无法恢复。

**源码部署**回滚：停止各服务，用升级前备份的 jar、配置文件和前端静态目录覆盖回去，并把服务改回 JDK 8 运行；标准模式还要改回 Flink 1.16 集群重新提交作业。v1.5.0 期间生成的 checkpoint 来自 Flink 1.20，Flink 1.16 无法恢复，提交时不要用 `-s` 指定它们（不带状态提交会重新消费 Kafka，见下文说明）。

数据库结构未变化，回滚后 `clklog_dc_data` 中的历史数据可被 v1.4.1 正常使用。

标准模式移走 checkpoint 后，作业会从 Kafka 最早保留的消息开始重新消费，可能导致数据重复（说明见升级步骤 5.1）。建议回滚前也按升级步骤第 2 步，先停止 `clklog-receiver` 并排空积压。

## 常见问题

**启动报 `invalid reference format`**：`.env` 缺少 `CLKLOG_VER=v1.5.0` 或值为空，见升级步骤第 4 步。

**标准模式 Flink 作业反复重启，日志报 `InaccessibleObjectException: Unable to make field ... java.util.Arrays$ArrayList.a accessible`**

Flink 容器缺少 JDK 17 模块开放配置。请确认使用的是 v1.5.0 的 `docker-compose-clklog-full.yml`。

源码部署时，请检查 Flink `conf/config.yaml` 中的 `env.java.opts.all`，参见[应用部署](../docs/deployment.md)第 8 节。

若使用自定义编排文件，在 `jobmanager` 和 `taskmanager` 的 `FLINK_PROPERTIES` 中补充：

```text
classloader.check-leaked-classloader: false
env.java.opts.all: --add-opens=java.base/java.util=ALL-UNNAMED --add-opens=java.base/java.lang=ALL-UNNAMED --add-opens=java.base/java.io=ALL-UNNAMED --add-opens=java.base/java.net=ALL-UNNAMED --add-opens=java.base/java.nio=ALL-UNNAMED --add-opens=java.base/java.lang.invoke=ALL-UNNAMED --add-opens=java.base/java.time=ALL-UNNAMED --add-opens=java.base/java.util.concurrent.atomic=ALL-UNNAMED
```

**标准模式 Flink 作业报 `NoClassDefFoundError`（Apache HttpClient5 / ClickHouse 连接实现相关）**

使用了未展平的 multi-release jar。请使用官方 `clklog/processing:v1.5.0` 镜像。

源码部署时，请在编译机上执行 `clklog-processing/scripts/flatten_mr_jar.py` 展平 jar，重新上传后再提交作业。

**标准模式升级后 `jobmanager` 容器退出（`Exited`）或作业反复重启，日志报 `ClassNotFoundException` / `Failed to restore` 等状态恢复错误**

镜像自动从 v1.4.1 的 checkpoint 恢复失败，处理方法见升级步骤 5.1。

**能否直接用新包里的 `.env`**

不能。新包 `.env` 是默认示例值。直接覆盖后，数据库密码、`TOKEN_SECRET`、`PROCESSING_JOB_ID` 会和现有环境不一致。

只在原 `.env` 上把版本改成 `CLKLOG_VER=v1.5.0`。

**是否需要重跑 `mysql_clklog.sql` 或 ClickHouse `init.sql`**：不需要，v1.5.0 与 v1.4.1 数据库结构完全一致。

**编译机构建 `clklog-ui` 报 Node 版本不匹配（`EBADENGINE` / Vite 启动失败）**

v1.5.0 起前端要求 Node `^22.18.0 || >=24.12.0`。请升级编译机的 Node，或用 `nvm` 切换后再试。

不要再设置 `NODE_OPTIONS=--openssl-legacy-provider`。

**从更早版本（v1.4.1 之前）跨版本升级**

先按 `v1.4.1` 的变更说明，完成容器编排结构以及 `.env` 里 `CLKLOG_VER` 机制的迁移。

然后再按本指南升级到 `v1.5.0`。
