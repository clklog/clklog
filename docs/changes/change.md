# ClkLog v1.6.0 版本变更说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 待定 |
| **升级前版本号** | v1.5.0    |

## 一、升级内容

v1.6.0 新增**机器人流量识别与机器人分析**功能。升级后，新进入系统的事件会按 User-Agent 规则实时分流：

- 判为真人的事件写入 `log_analysis`，进入原有统计报表。
- 判为机器人的事件写入新表 `log_analysis_bot`，供「机器人分析」页面查询。
- 原「排除 UA」命中后不再丢弃日志，改为写入 `log_analysis_bot`，且不进入常规统计。

### 1. 前端变更

- 新增静态路由 `/botAnalysis` 及「机器人分析」菜单与分析页面，包含流量概览、分类、地域、搜索引擎抓取、AI 爬虫抓取、IP 明细，以及三处 Excel 导出。
- 全局设置与项目管理中，原「排除的 UA」文案调整为「机器人用户代理列表」（配置字段名仍为 `excludedUa`，已有规则继续生效）。

### 2. 后端与识别引擎变更

- **公共模块（`clklog-core`）**：
  - 新增 `UaTrafficClassifier` 实时识别规则，接收端与 Flink 处理端共用同一套分类逻辑；UA 解析库 Yauaa 升级至 `8.3.0`。
  - 命中任一规则即写入机器人表，按优先级取单一分类：`ai_crawler`（AI 爬虫）> `search_engine`（搜索引擎）> `headless_browser`（无头浏览器）> `script_crawler`（脚本爬虫）> `other`（排除 UA 黑名单、Yauaa Robot/Hacker 类型、攻击载荷 UA）。
- **数据写入端（`clklog-receiver` / `clklog-processing`）**：
  - 入库前完成实时分流，机器人行额外写入 `is_bot`、`bot_score`、`bot_reason`、`device_class`、`agent_class`、`search_engine_verify_status`、`ai_verify_status`、`bot_category`、`bot_subcategory` 字段。
  - 启动时会检查 `log_analysis_bot` 表及上述字段是否存在，缺表或缺列时无法正常写入。
  - 新增可选的搜索引擎 / AI IP 库校验：读取 Redis Hash `ClkLog:Traffic:SearchEngineIpLibrary`（field 为 `引擎或厂商|cidr`，value 为包含 `engine`、`cidr`、`source`、`verified_at`、`expires_at`、`library_version` 的 JSON）。空库或未命中仅标记为未验证，不改变机器人分流结果；接收端默认每 60 秒刷新一次快照（未配置 `traffic.search-engine-ip-refresh-ms` 时为 10 分钟），处理端固定每 60 秒刷新一次。
- **查询与导出（`clklog-api`）**：
  - 新增 `/bot/*` 统计查询接口。
  - 新增 `/download/exportEnginePageDetail`、`/download/exportAiPageDetail`、`/download/exportBotIpDetail` 导出接口，单次导出默认上限 5000 行，可通过 `clklog-api.export-max-rows` 或环境变量 `CLKLOG_BOT_EXPORT_MAXROWS` 覆盖。

### 3. 数据库与汇总任务变更

- ClickHouse 新增机器人明细表 `log_analysis_bot` 以及 8 张按日汇总表（`bot_overview_bydate`、`bot_category_summary_bydate`、`bot_area_bydate`、`bot_engine_page_summary_bydate`、`bot_engine_page_detail_bydate`、`bot_ip_detail_bydate`、`bot_ai_page_summary_bydate`、`bot_ai_page_detail_bydate`）。
- `clklog-init/scripts/init.sql` 已包含上述增量建表语句（均带 `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`），同时新增 8 个按分钟执行的 `bot_*` 汇总计算脚本。
- 另有手工增量建表脚本 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)，用于在重启前单独创建 `log_analysis_bot` 表。

### 4. 统计口径说明

- 历史已写入 `log_analysis` 的数据不会重算或迁移至机器人表，升级前入库的爬虫流量仍留在原有报表中。
- 「机器人分析」中的真人对照数据来自原有流量汇总；跨升级时点的查询区间会同时包含升级前未拆分流量和升级后已拆分真人流量。

## 二、如何升级

| 部署方式 | 升级概要 |
| --- | --- |
| Docker 快速模式 | 更新 `.env` 中的 `CLKLOG_VER=v1.6.0`，先启动 `clklog-init` 确认新表建好，再启动其余服务 |
| Docker 标准模式 | 同上，并关注 Flink 作业从 checkpoint 恢复 |
| 源码部署 | 更新 `clklog-init` 的 `scripts` 目录并在 `application.yml` 追加 8 个机器人汇总任务后重启 `clklog-init`（或先执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)），再替换 `api`、`receiver`、`processing` 与前端 |

具体操作步骤、注意事项与回滚方法，请参阅 **[升级操作手册](upgrade.md)**。
