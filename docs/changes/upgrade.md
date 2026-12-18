# ClkLog v1.5.0 → v1.6.0 升级操作手册

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 待定 |
| **升级前版本号** | v1.5.0    |

本文介绍从 v1.5.0 升级到 v1.6.0 的操作步骤。版本变更内容请参阅[版本变更说明](change.md)。

## 升级前必读

> ⚠️ 1. **必须更新 `.env` 中的版本号** 为 `CLKLOG_VER=v1.6.0`。
>
>    漏掉或置空会导致镜像 tag 为空（如 `.../clklog/ui:`），启动报 `invalid reference format`。
>
> ⚠️ 2. **先让 `clklog-init` 建好机器人表，再启动接收端和 Flink 作业。**
>
>    v1.6.0 启动时会检查 `log_analysis_bot`。表不存在时，快速模式的 `clklog-receiver` 无法启动；标准模式的 Flink 作业会在连接 ClickHouse 后退出。`jobmanager` 未配置自动重启，需等建表成功后再启动。
>
> ⚠️ 3. **不要用新包里的 `.env` 和 `clklog_dc_config/` 覆盖现有文件**，否则数据库密码、密钥等自定义配置会被重置。
>
> ⚠️ 4. **历史数据不会迁移。** 升级前已写入 `log_analysis` 的流量仍留在原报表中，仅升级后的新事件会分流到机器人表。
>
> ⚠️ 5. **标准模式升级后，Flink 作业会尝试从 v1.5.0 的 checkpoint 恢复。** 因 `LogBean` 增加了流量判定字段，恢复失败时请按第 5.1 节处理。

- **Docker 部署**：新表由新版本 `clklog-init` 镜像在启动时自动执行内置 `scripts/init.sql` 创建（带 `IF NOT EXISTS`，不会删除已有数据），无需手工执行 SQL。
- **源码部署**：将新版本 `init/scripts` 更新到 `clklog-init` 工作目录并在 `application.yml` 追加汇总任务后重启即可自动建表；如需提前单独创建 `log_analysis_bot` 表，可执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)。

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

以下以**快速模式**（`docker-compose-clklog-simple.yml`）为例。**标准模式**请将命令中的文件名替换为 `docker-compose-clklog-full.yml`。

默认在现有 `clklog-docker-compose` 部署目录内执行。

### 1. 备份

```bash
cd ..
tar -czf clklog-compose-1.5.0.bak.tar.gz --exclude='clklog_dc_data' clklog-docker-compose
cd clklog-docker-compose
```

### 2. 停止服务

**标准模式**建议先停止数据接收，等 Flink 消费完 Kafka 积压数据后再整体停止，以降低第 5.1 节状态恢复失败的风险（停收期间新上报数据不会被接收，请选择低峰期操作）：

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

> ⚠️ 不要加 `-v` 参数（会删除数据卷），`clklog_dc_data` 目录全程不可删除。

### 3. 更新版本号（关键）

只修改现有 `.env` 中的版本号，不要复制新包里的 `.env` 和 `clklog_dc_config/`：

```bash
grep -q '^CLKLOG_VER=' .env && sed -i 's/^CLKLOG_VER=.*/CLKLOG_VER=v1.6.0/' .env || sed -i '/^PROJECT_NAME=/a CLKLOG_VER=v1.6.0' .env
grep '^CLKLOG_VER=' .env          # 必须输出 CLKLOG_VER=v1.6.0
```

### 4. 先建表，再启动业务

拉取镜像后，先只启动数据库、缓存和初始化服务：

```bash
docker compose -f docker-compose-clklog-simple.yml pull
docker compose -f docker-compose-clklog-simple.yml up -d clickhouse redis mysql clklog-init
```

等待约 20 秒（`clklog-init` 启动后会先休眠 10 秒，再执行 `init.sql`），确认机器人明细表已存在（应输出 `1`）：

```bash
docker compose -f docker-compose-clklog-simple.yml exec clickhouse \
  clickhouse-client -u "$CK_USER_NAME" --password "$CK_USER_PWD" \
  -q "EXISTS TABLE ${CLKLOG_LOG_DB}.log_analysis_bot"
```

确认 8 张机器人汇总表：

```bash
docker compose -f docker-compose-clklog-simple.yml exec clickhouse \
  clickhouse-client -u "$CK_USER_NAME" --password "$CK_USER_PWD" \
  -q "SHOW TABLES FROM ${CLKLOG_LOG_DB} LIKE 'bot%'"
```

应输出：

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

如果 `EXISTS` 不是 `1`，查看初始化日志并先解决问题，再继续启动后续服务：

```bash
docker compose -f docker-compose-clklog-simple.yml logs --tail=200 clklog-init
```

### 5. 启动其余服务

```bash
docker compose -f docker-compose-clklog-simple.yml up -d
```

#### 5.1 标准模式：Flink 作业状态恢复

`jobmanager` 容器启动时，会自动查找 `clklog_dc_data/processing/checkpoints/<PROCESSING_JOB_ID>/` 下最新的 `chk-*` 并恢复作业状态。由于 `LogBean` 增加了流量判定字段，若窗口状态中仍有 v1.5.0 未写出的事件，反序列化可能失败。

启动后观察 `jobmanager` 日志：

```bash
docker compose -f docker-compose-clklog-full.yml logs -f --tail=200 jobmanager
```

如果出现状态恢复失败（如 `Failed to restore`、`StateMigrationException` 或序列化异常），且 `jobmanager` 容器退出（`Exited`）或作业反复重启，请移走旧 checkpoint 后重新启动：

```bash
docker compose -f docker-compose-clklog-full.yml down
sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.5.0.bak
sudo bash clklog_init.sh     # 重新创建 checkpoints 目录并设置权限
docker compose -f docker-compose-clklog-full.yml up -d clickhouse redis mysql clklog-init
# 确认 log_analysis_bot 存在后
docker compose -f docker-compose-clklog-full.yml up -d
```

> ⚠️ 不带 checkpoint 启动时，作业会从 Kafka `clklog` topic 中最早保留的消息开始重新消费（`OffsetsInitializer.earliest()`），Kafka 保留期内的历史消息会再次写入 ClickHouse 并按 v1.6.0 规则分流，可能导致真人侧出现重复统计。如需避免重复，请在移走 checkpoint 前确认积压已清零，并评估清理 `clklog` topic 中的已消费历史消息。

### 6. 验证

1. 确认升级后的服务镜像 tag 已切换为 `v1.6.0`：

   ```bash
   docker compose -f docker-compose-clklog-simple.yml config | grep 'image:'
   ```

   重点确认 `api`、`init`、`manage`、`receiver`、`ui`（以及标准模式的 `processing`）为 `v1.6.0`。

2. 执行 `docker compose -f <编排文件> ps -a`，确认各业务容器均为 `Up`（或 `healthy`）；标准模式中一次性初始化容器 `init-kafka` 为 `Exited (0)` 属正常现象。
3. 登录前端，确认菜单出现「机器人分析」。使用一条爬虫 UA 上报新事件后，该事件应出现在「机器人分析」中（汇总按分钟计算，页面展示可能滞后 1~2 分钟），不再计入常规浏览量。
4. **标准模式**打开 Flink 控制台（`http://YOUR_DOMAIN/flink/#/overview`），确认 `clklog-processing` 作业处于 `RUNNING`。

## 源码部署

### 0. 升级前备份

- 备份各服务目录（如 `/usr/local/services/clklog-*`，含旧 jar、`application.yml` 与 `config.properties`）。
- 备份 `clklog-init` 工作目录下的 `scripts` 目录。
- 备份前端静态目录（如 `/usr/share/nginx/html`），**尤其是其中的 `config.js`**。
- 备份 ClickHouse 数据库。

### 1. 编译并上传新版发布包

按[应用部署](../docs/deployment.md)第 1.3、1.4 节在编译机打包并上传产物（标准模式需对 `clklog-processing` 执行 `flatten_mr_jar.py` 展平 jar）。

### 2. 更新 `clklog-init` 并建表

1. 将新发布包 `init/scripts/` 目录更新到服务器 `clklog-init` 工作目录的 `scripts/`（包含更新后的 `init.sql` 及新增的 8 个 `bot_*.sql` 汇总脚本）。`clklog-init` 每次启动都会执行 `init.sql`，语句均带 `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`，不会清空已有数据。
2. 如需在重启 `clklog-init` 前提前建好 `log_analysis_bot` 明细表，也可在目标库手动执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)：

   ```bash
   clickhouse-client -u CK_USER --password CK_PASSWORD -d clklog --multiquery < upgrade_v1.6.0.sql
   ```

3. 在服务器 `clklog-init` 正在使用的 `application.yml` 中，给 `init.quartz` 追加以下 8 项定时任务（保留原有任务）：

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

4. 此时先不要启动新的 `clklog-receiver` 和 Flink。先重启 `clklog-init`，确认 ClickHouse 中已存在 `log_analysis_bot` 和 8 张 `bot_*_bydate` 汇总表。

### 3. 替换接收、查询和数据处理

- 替换 `clklog-api`、`clklog-receiver` 的 jar 后重启。导出上限默认 5000 行，如需调整可配置 `clklog-api.export-max-rows` 或环境变量 `CLKLOG_BOT_EXPORT_MAXROWS`。
- **标准模式**：用展平后的 `clklog-processing-jar-with-dependencies.jar` 替换旧 jar；作业停止、Kafka 排空与 checkpoint 恢复处理方式与 Docker 部署第 5.1 节一致（提交时先尝试用 `-s` 指定 v1.5.0 最新 checkpoint，恢复失败则去掉 `-s` 重新提交）。

### 4. 替换前端

清空 `/usr/share/nginx/html`，拷贝发布包 `ui` 目录下的全部文件，然后**用备份的 `config.js` 覆盖** `/usr/share/nginx/html/config.js`。

> ⚠️ 发布包自带的 `config.js` 为示例配置，必须沿用原环境的 `config.js`。

## 回滚

### Docker 部署回滚

在 `clklog-docker-compose` 目录内执行（标准模式请将文件名替换为 `docker-compose-clklog-full.yml`）：

```bash
docker compose -f docker-compose-clklog-simple.yml down

cd ..
# 直接覆盖解压：恢复 v1.5.0 配置与编排文件，不会触碰 clklog_dc_data/
tar -xzf clklog-compose-1.5.0.bak.tar.gz

cd clklog-docker-compose
grep '^CLKLOG_VER=' .env          # 应输出 CLKLOG_VER=v1.5.0

# 仅标准模式：若 v1.6.0 的 checkpoint 无法被旧作业恢复，启动前先移走并重建目录
# sudo mv clklog_dc_data/processing/checkpoints clklog_dc_data/processing/checkpoints.v1.6.0.bak
# sudo bash clklog_init.sh

docker compose -f docker-compose-clklog-simple.yml up -d
```

> ⚠️ **不要删除 `clklog-docker-compose` 目录后再解压。** `clklog_dc_data/` 未包含在备份包中，删除后数据将无法恢复。

### 源码部署回滚

停止各服务，用升级前备份的 jar、`scripts`、配置文件和前端静态目录覆盖恢复；`clklog-init` 的 `application.yml` 去掉本次追加的 8 个任务后再启动。标准模式改回 v1.5.0 的 processing jar 重新提交作业（若 v1.6.0 checkpoint 无法恢复则去掉 `-s`）。

ClickHouse 中新增的机器人表可保留，v1.5.0 不会读取它们；升级期间已写入 `log_analysis_bot` 的事件不会自动迁回 `log_analysis`。

## 常见问题

**启动报 `invalid reference format`**：`.env` 缺少 `CLKLOG_VER=v1.6.0` 或值为空，见升级步骤第 3 步。

**快速模式 `clklog-receiver` 反复重启，日志报 `Missing bot table` 或 `log_analysis_bot`**：机器人表尚未建好，确认 `clklog-init` 已使用 `v1.6.0` 并完成建表后再启动 receiver。

**标准模式 `jobmanager` 退出，日志报机器人表不存在**：先完成第 4 步建表，再重新执行 `up -d` 启动 `jobmanager`。

**标准模式升级后 `jobmanager` 报 `Failed to restore` 或序列化错误**：v1.5.0 的 checkpoint 与新 `LogBean` 不兼容，按第 5.1 节处理。

**「机器人分析」打开后全是空的**：新表仅统计升级后入库的机器人事件，请先触发新的爬虫请求并等待 1~2 分钟让汇总任务执行。源码部署若明细表 `log_analysis_bot` 有数据但汇总表为空，请检查 `clklog-init` 的 `application.yml` 是否已追加 8 个 `bot_*` 任务，以及工作目录 `scripts/` 下是否已放入发布包 `init/scripts/` 中的对应 `bot_*.sql`。

**升级后常规报表的新增流量变少**：属于分流正常现象，爬虫、脚本、无头浏览器及命中排除 UA 的新事件改记入机器人分析，不再计入常规浏览量。

**排除 UA 里的旧规则还有效吗**：有效。字段名仍为 `excludedUa`，只是命中后由丢弃改为写入机器人表。

**是否必须配置搜索引擎 IP 库**：不必须。未配置 `ClkLog:Traffic:SearchEngineIpLibrary` 时仍按 UA 规则正常分流，IP 状态仅记为未验证，不会将机器人改判为真人。

**能否直接用新包里的 `.env`**：不能。只在原 `.env` 中修改 `CLKLOG_VER=v1.6.0`。

**是否需要手工执行升级 SQL**：Docker 部署不需要，`clklog-init` 启动时会自动执行内置 `init.sql`。源码部署更新 `clklog-init` 的 `scripts/` 并重启后也会自动执行 `init.sql` 建表；如需提前手工建 `log_analysis_bot` 表，可执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)。

**从更早版本（v1.5.0 之前）跨版本升级**：请先按 v1.5.0 发布包中的升级手册升级至 v1.5.0，再按本手册升级至 `v1.6.0`。
