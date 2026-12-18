# ClkLog v1.5.0 → v1.6.0 升级操作手册

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 待定 |
| **升级前版本号** | v1.5.0    |

本文是升级操作步骤。v1.6.0 具体改了哪些内容，请参阅[版本变更说明](change.md)。

## 升级前必读

> ⚠️ 1. **必须更新 `.env` 中的版本号** 为 `CLKLOG_VER=v1.6.0`。
>
>    漏掉或置空会导致镜像 tag 为空（如 `.../clklog/ui:`），启动报 `invalid reference format`。
>
> ⚠️ 2. **先让 `clklog-init` 建好机器人表，再启动接收端和 Flink 作业。**
>
>    v1.6.0 启动时会检查 `log_analysis_bot`。表还不存在时，快速模式的 `clklog-receiver` 起不来；标准模式的 Flink 作业会在连接 ClickHouse 后退出。`jobmanager` 没有配置自动重启，需要等建表成功后再启动。
>
> ⚠️ 3. **不要用新包里的 `.env` 和 `clklog_dc_config/` 覆盖现有文件**，否则数据库密码、密钥等自定义配置会被重置。
>
>    v1.6.0 的编排文件和 `clklog_dc_config/` 与 v1.5.0 相同，**不必为了这次升级替换它们**。
>
> ⚠️ 4. **历史数据不会迁移。** 升级前已经写入 `log_analysis` 的流量仍留在原报表中。只有升级之后的新事件才会拆到机器人表。跨过升级时点查看报表时，常规统计和「机器人分析」的口径并不覆盖同一批历史数据。
>
> ⚠️ 5. **标准模式升级后，Flink 作业会尝试从 v1.5.0 的 checkpoint 恢复。** `LogBean` 增加了流量判定字段，恢复失败时请按第 5.1 节处理。

MySQL 结构无变更，不要重跑 `mysql_clklog.sql`。

- **Docker 部署**：新表由新版本 `clklog-init` 镜像在启动时执行其中的 `scripts/init.sql` 创建。语句带 `IF NOT EXISTS`，不会删除已有数据。镜像里的脚本是完整安装脚本，升级时不用再从文档目录拷贝。
- **源码部署**：`clklog-init/scripts` 只给全新安装使用。升级请使用 [scripts](scripts/) 里的增量脚本，不要用全新安装的 `init.sql` 覆盖现有脚本目录。

## 升级流程总览

| 步骤 | 操作 | 快速模式 | 标准模式 |
| --- | --- | :---: | :---: |
| 1 | 备份编排目录 | ✓ | ✓ |
| 2 | 停止服务（标准模式先排空 Kafka 积压） | ✓ | ✓ |
| 3 | 更新 `.env` 版本号 | ✓ | ✓ |
| 4 | 只启动基础服务和 `clklog-init`，确认新表 | ✓ | ✓ |
| 5 | 启动其余服务 | ✓ | ✓ |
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
tar -czf clklog-compose-1.5.0.bak.tar.gz --exclude='clklog_dc_data' clklog-docker-compose
cd clklog-docker-compose
```

### 2. 停止服务

**标准模式**建议先停止数据接收，等 Flink 消费完 Kafka 中的积压数据后再整体停止。这样窗口里基本没有未写出的旧事件，可以降低第 5.1 节中状态恢复失败的风险（停止接收期间新上报的数据不会被接收，请选择业务低峰期操作）：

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

### 3. 更新版本号（关键）

编排文件和 `clklog_dc_config/` 与 v1.5.0 相同，这一步只改版本号：

```bash
grep -q '^CLKLOG_VER=' .env && sed -i 's/^CLKLOG_VER=.*/CLKLOG_VER=v1.6.0/' .env || sed -i '/^PROJECT_NAME=/a CLKLOG_VER=v1.6.0' .env
grep '^CLKLOG_VER=' .env          # 必须输出 CLKLOG_VER=v1.6.0
```

> ⚠️ **不要复制新包里的 `.env` 和 `clklog_dc_config/`。** 直接覆盖会重置 ClickHouse 密码、`TOKEN_SECRET`、`PROCESSING_JOB_ID` 和前端 `config.js`。

### 4. 先建表，再启动业务

拉取镜像后，先只启动数据库、缓存和初始化服务：

```bash
docker compose -f docker-compose-clklog-simple.yml pull
docker compose -f docker-compose-clklog-simple.yml up -d clickhouse redis mysql clklog-init
```

等待约 20 秒（`clklog-init` 启动后会先休眠 10 秒，再执行 `init.sql`），然后确认机器人表已经存在。下面这条命令应输出 `1`：

```bash
docker compose -f docker-compose-clklog-simple.yml exec clickhouse \
  clickhouse-client -u "$CK_USER_NAME" --password "$CK_USER_PWD" \
  -q "EXISTS TABLE ${CLKLOG_LOG_DB}.log_analysis_bot"
```

再确认 8 张汇总表：

```bash
docker compose -f docker-compose-clklog-simple.yml exec clickhouse \
  clickhouse-client -u "$CK_USER_NAME" --password "$CK_USER_PWD" \
  -q "SHOW TABLES FROM ${CLKLOG_LOG_DB} LIKE 'bot%'"
```

应能看到：

```text
bot_ai_page_detail_bydate
bot_ai_page_summary_bydate
bot_area_bydate
bot_category_summary_bydate
bot_engine_page_detail_bydate
bot_engine_page_summary_bydate
bot_ip_detail_bydate
bot_overview_bydate
```

如果 `EXISTS` 不是 `1`，查看初始化日志：

```bash
docker compose -f docker-compose-clklog-simple.yml logs --tail=200 clklog-init
```

看到 `initDb error` 时，先解决问题再继续，不要启动 receiver 或 Flink。

### 5. 启动其余服务

```bash
docker compose -f docker-compose-clklog-simple.yml up -d
```

#### 5.1 标准模式：Flink 作业状态恢复

`jobmanager` 容器（使用 `processing` 镜像）启动时，会自动查找 `clklog_dc_data/processing/checkpoints/<PROCESSING_JOB_ID>/` 下最新的 `chk-*`，并从中恢复作业状态。

这次 Flink 版本仍是 1.20.5，但 `LogBean` 增加了流量判定字段。若窗口状态里还有 v1.5.0 未写出的事件，反序列化可能失败。按第 2 步先排空积压，可以把这个窗口清到接近空。

启动后请观察 `jobmanager` 日志：

```bash
docker compose -f docker-compose-clklog-full.yml logs -f --tail=200 jobmanager
```

如果出现状态恢复失败（例如 `Failed to restore`、`StateMigrationException`、序列化相关异常），并且 `jobmanager` 容器退出（`ps -a` 显示为 `Exited`）或作业反复重启，请将旧 checkpoint 移走后重新启动：

```bash
docker compose -f docker-compose-clklog-full.yml down
sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.5.0.bak
sudo bash clklog_init.sh     # 重新创建 checkpoints 目录并设置权限
docker compose -f docker-compose-clklog-full.yml up -d clickhouse redis mysql clklog-init
# 确认 log_analysis_bot 存在后
docker compose -f docker-compose-clklog-full.yml up -d
```

> ⚠️ 不带 checkpoint 启动时，作业会从 Kafka `clklog` topic 中**最早保留的消息**开始重新消费（代码使用 `OffsetsInitializer.earliest()`）。Kafka 保留期内的历史消息会再次写入 ClickHouse。这些重放事件会按 v1.6.0 的规则分流，机器人进 `log_analysis_bot`，真人再次写入 `log_analysis`，真人侧可能出现重复统计。
>
> 如需避免重复，请在移走 checkpoint 前确认积压已清零，并评估是否清理 `clklog` topic 中已消费的历史消息（例如删除并重建 topic）。此操作不可逆，建议先在测试环境演练。

### 6. 验证

```bash
docker compose -f docker-compose-clklog-simple.yml config | grep 'image:'
```

确认业务镜像 tag 全部为 `v1.6.0`，gateway 仍为 `1.30.8`。基础镜像版本与 v1.5.0 相同。

快速模式输出如下：

```text
image: registry.cn-shanghai.aliyuncs.com/clklog/clickhouse_clickhouse-server:23.2.1
image: registry.cn-shanghai.aliyuncs.com/clklog/api:v1.6.0
image: registry.cn-shanghai.aliyuncs.com/clklog/init:v1.6.0
image: registry.cn-shanghai.aliyuncs.com/clklog/manage:v1.6.0
image: registry.cn-shanghai.aliyuncs.com/clklog/receiver:v1.6.0
image: registry.cn-shanghai.aliyuncs.com/clklog/ui:v1.6.0
image: registry.cn-shanghai.aliyuncs.com/clklog/nginx:1.30.8
image: registry.cn-shanghai.aliyuncs.com/clklog/mysql:8.4
image: registry.cn-shanghai.aliyuncs.com/clklog/redis:7.0
```

标准模式还会额外包含：

- `processing:v1.6.0`，`jobmanager` 与 `taskmanager` 各一行
- `bitnami_kafka:3.6.2`，`kafka` 与 `init-kafka` 各一行
- `bitnami_zookeeper:3.9.2`

随后执行 `docker compose -f <编排文件> ps -a`，检查所有容器状态均为 `Up`（或 `healthy`）。标准模式中，一次性初始化容器 `init-kafka` 显示为 `Exited (0)` 属于正常现象。

登录前端，确认原有菜单和历史统计仍可打开，并出现「机器人分析」。用一条爬虫 UA 上报一条新事件后，该事件应出现在机器人分析中，而不再增加对应项目的常规浏览量。汇总任务按分钟计算，页面上看到数字可能比入库晚一两分钟。

**标准模式**再打开 Flink 控制台（`http://YOUR_DOMAIN/flink/#/overview`），确认 `clklog-processing` 作业处于 `RUNNING`。

搜索引擎 IP 库可以先不配。不配时，UA 已经识别出的机器人仍写入机器人表，校验状态为未验证。

## 源码部署

运行环境与 v1.5.0 相同：编译机和服务器继续使用 JDK 17；前端继续使用 Node.js `^22.18.0 || >=24.12.0`；标准模式的 Flink 继续使用 **1.20.5**。不需要重装这些组件。

0. **升级前备份**
   - 备份各服务目录（如 `/usr/local/services/clklog-*`，含旧 jar、`application.yml` 与 `config.properties`）。
   - 备份 `clklog-init` 工作目录下的整个 `scripts` 目录。
   - 备份前端静态目录（如 `/usr/share/nginx/html`），**尤其是其中的 `config.js`**。
   - 备份 ClickHouse 库。本次只做加表，备份用于回滚后核对数据，不是为了执行删表。

1. **在编译机上制作发布包并上传**

   编译方式与[应用部署](../docs/deployment.md)第 1.3、1.4 节相同。标准模式仍要在编译机上执行 `clklog-processing/scripts/flatten_mr_jar.py` 展平 jar。服务器上不编译。

2. **先执行升级脚本并补上汇总 SQL**
   - 仓库 `clklog/clklog-init/scripts` 和发布包里的 `init/scripts` 是**全新安装**用的完整脚本。升级时不要整目录覆盖服务器上的 `scripts`，也不要替换其中的 `init.sql`。
   - 本次升级用到的脚本在 [scripts](scripts/)：
     - `upgrade_v1.6.0.sql`：只建 `log_analysis_bot` 和 8 张 `bot_*` 汇总表。不迁移历史数据，不修改已有表。
     - `bot_overview_bydate.sql`、`bot_category_summary_bydate.sql`、`bot_area_bydate.sql`、`bot_engine_page_summary_bydate.sql`、`bot_engine_page_detail_bydate.sql`、`bot_ip_detail_bydate.sql`、`bot_ai_page_summary_bydate.sql`、`bot_ai_page_detail_bydate.sql`：汇总计算，由 `clklog-init` 按分钟执行。
   - 把上述 8 个 `bot_*.sql` 拷贝到服务器 `clklog-init` 工作目录的 `scripts/`。只增加这 8 个文件，保留原有脚本。
   - 把 `upgrade_v1.6.0.sql` 中的 `${CLKLOG_LOG_DB}` 换成实际库名（默认 `clklog`）后执行：

     ```bash
     clickhouse-client -u CK_USER --password CK_PASSWORD --multiquery < upgrade_v1.6.0.sql
     ```

   - `clklog-init` 的 jar 可以不换（Java 代码无变更）。程序从**工作目录**读取 `scripts`。只换 jar、不放入这 8 个 sql 时，汇总任务不会计算。
   - 在服务器正在使用的 `application.yml` 里，给 `init.quartz` 追加下面 8 项（已有任务保持不动）：

     ```yaml
     bot_overview_bydate: '0 */1 * * * ?'
     bot_category_summary_bydate: '0 */1 * * * ?'
     bot_area_bydate: '0 */1 * * * ?'
     bot_engine_page_summary_bydate: '0 */1 * * * ?'
     bot_engine_page_detail_bydate: '0 */1 * * * ?'
     bot_ip_detail_bydate: '0 */1 * * * ?'
     bot_ai_page_summary_bydate: '0 */1 * * * ?'
     bot_ai_page_detail_bydate: '0 */1 * * * ?'
     ```

   - 此时先不要启动新的 receiver 和 Flink。建表脚本执行完成后重启 `clklog-init`，确认 ClickHouse 中已有 `log_analysis_bot` 和上面的 `bot_*` 表。

3. **替换接收、查询和数据处理**
   - 替换 `clklog-api`、`clklog-receiver` 的 jar 后，用 JDK 17 重启。这两个服务的 `application.yml` 可以沿用。导出上限不写时默认为 5000 行；需要调整时增加 `clklog-api.export-max-rows`，或设置环境变量 `CLKLOG_BOT_EXPORT_MAXROWS`。
   - `clklog-manage` 源码无变更，可以不替换。
   - **无需单独部署 `clklog-core.jar`**，它已经打进 api、receiver、processing。
   - 标准模式：用已展平的 `processing/clklog-processing-jar-with-dependencies.jar` 替换旧 jar。`config.properties` 可以沿用；IP 库键的默认值是 `ClkLog:Traffic:SearchEngineIpLibrary`。
   - 作业状态恢复与 Docker 部署的第 5.1 节相同：先停 receiver、排空 Kafka，再停旧作业；提交时先用 `-s` 指向 v1.5.0 最新 checkpoint；恢复失败则去掉 `-s` 重新提交。去掉之后会从 Kafka 最早保留的消息重新消费，真人数据可能重复。

4. **替换前端**
   - 清空 `/usr/share/nginx/html`，拷贝发布包 `ui` 目录下的全部文件，然后**用升级前备份的 `config.js` 覆盖** `/usr/share/nginx/html/config.js`。
     > ⚠️ 发布包里 `config.js` 的默认值是演示配置。直接使用会导致前端无法访问接口。v1.5.0 的 `config.js` 可以直接沿用。

## 回滚

在 `clklog-docker-compose` 目录内执行（标准模式请将文件名替换为 `docker-compose-clklog-full.yml`）：

```bash
docker compose -f docker-compose-clklog-simple.yml down

cd ..
# 直接覆盖解压：恢复 v1.5.0 的编排文件、.env、clklog_init.sh 与 clklog_dc_config/，不会触碰 clklog_dc_data/
tar -xzf clklog-compose-1.5.0.bak.tar.gz

cd clklog-docker-compose
grep '^CLKLOG_VER=' .env          # 应输出 CLKLOG_VER=v1.5.0

# 仅标准模式：若 v1.6.0 的 checkpoint 无法被当前作业恢复，启动前先移走并重建目录
# sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.6.0.bak
# sudo bash clklog_init.sh

docker compose -f docker-compose-clklog-simple.yml up -d
```

> ⚠️ **不要删除 `clklog-docker-compose` 目录后再解压。** 数据目录 `clklog_dc_data/` 位于该目录内，而且没有包含在备份包中，删除后数据将无法恢复。

**源码部署**回滚：停止各服务，用升级前备份的 jar、`scripts`、配置文件和前端静态目录覆盖回去。`clklog-init` 的 `application.yml` 去掉本次追加的 8 个任务后再启动。标准模式改回 v1.5.0 的 processing jar 重新提交作业；v1.6.0 期间生成的 checkpoint 若无法恢复，提交时不要加 `-s`。

机器人表可以留在 ClickHouse 中，v1.5.0 不会读取它们。升级期间写入 `log_analysis_bot` 的事件不会自动回到 `log_analysis`，回滚后的常规报表里看不到这部分流量。

标准模式移走 checkpoint 后，作业会从 Kafka 最早保留的消息开始重新消费，可能导致数据重复（说明见升级步骤 5.1）。

## 常见问题

**启动报 `invalid reference format`**：`.env` 缺少 `CLKLOG_VER=v1.6.0` 或值为空，见升级步骤第 3 步。

**快速模式 `clklog-receiver` 反复重启，日志里有 `Missing bot table` 或 `log_analysis_bot`**

机器人表还没有建好，receiver 在启动检查时退出。确认 `clklog-init` 使用的是 v1.6.0 镜像，并按升级步骤第 4 步核对 `EXISTS TABLE`。表出现后再启动 receiver。

**标准模式 `jobmanager` 退出，日志在打开 ClickHouse 时报机器人表不存在**

同样先完成升级步骤第 4 步，再启动 `jobmanager`。这个容器没有 `restart` 策略，建表后需要再执行一次 `up -d`。

**标准模式升级后 `jobmanager` 报 `Failed to restore` 或序列化错误**

v1.5.0 的 checkpoint 与新的 `LogBean` 不兼容。处理方法见升级步骤 5.1。

**「机器人分析」打开后全是空的**

新表只统计升级之后写入 `log_analysis_bot` 的事件，历史流量不会补进去。请先确认有新的机器人请求入库，并等待一两分钟让汇总任务跑完。

源码部署时，若 `application.yml` 没有追加 8 个 `bot_*` 任务，或工作目录里没有 [scripts](scripts/) 中对应的 `bot_*.sql`，汇总会一直为空。明细表 `log_analysis_bot` 有数据、汇总表没有数据时，就是这个原因。

**升级后常规报表的新增流量变少**

这是分流结果。爬虫、脚本、无头浏览器和命中排除 UA 的新事件改记在机器人分析中，不再计入常规浏览量。升级前的历史数字不会因此被改写。

**排除 UA 里的旧规则还有效吗**

有效。字段仍是 `excludedUa`。区别是命中后写入机器人表，供机器人分析查看，而不是直接丢弃。排除 IP、排除 URL 参数的行为与 v1.5.0 相同。

**是否必须配置搜索引擎 IP 库**

不必须。Redis 中没有 `ClkLog:Traffic:SearchEngineIpLibrary` 时，系统仍按 UA 分流。IP 未命中只表示未验证，不会把机器人改判为真人。本版本不会自动抓取或更新这个库。

**能否直接用新包里的 `.env`**

不能。新包 `.env` 是默认示例值。只在原 `.env` 上把版本改成 `CLKLOG_VER=v1.6.0`。

**是否需要重跑 `mysql_clklog.sql`**：不需要。

**是否需要手工执行一份升级 SQL**：Docker 部署不需要。新版本 `clklog-init` 启动时会执行镜像内的 `scripts/init.sql`。源码部署需要执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)，不要重跑完整的 `init.sql`，也不要重跑 `mysql_clklog.sql`。

**从更早版本（v1.5.0 之前）跨版本升级**

先按 v1.5.0 发布包中的升级手册，完成 JDK 17、Flink 1.20.5 和 Vue 3 的升级。

然后再按本指南升级到 `v1.6.0`。
