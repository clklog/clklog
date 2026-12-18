# ClkLog v1.6.0 版本变更说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 待定 |
| **升级前版本号** | v1.5.0    |

## 一、更新概要

v1.6.0 增加**机器人流量识别与机器人分析**。JDK、Flink、Nginx、Vue 技术栈和 MySQL 结构都没有变化。

升级之后，**新进入系统的事件**会按 User-Agent 规则分流：

- 判为真人的事件仍写入 `log_analysis`，原有统计报表继续使用这张表。
- 判为机器人的事件写入新表 `log_analysis_bot`，由「机器人分析」页面查询。
- 项目或全局设置里的「排除 UA」不再丢弃日志，命中后同样写入机器人表，并且不进入常规统计。

**升级了什么**

- 新增菜单「机器人分析」：流量概览、分类、地域、搜索引擎抓取、AI 爬虫抓取、IP 明细，以及三处 Excel 导出。
- ClickHouse 新增机器人明细表和 8 张按日汇总表。`clklog-init` 启动时自动建表，并每轮计算这些汇总。
- 接收端（快速模式）和 Flink 作业（标准模式）使用同一套识别规则。
- UA 解析库 Yauaa 从 `7.26.1` 升级到 `8.3.0`，用于读取 `AgentClass` / `DeviceClass`。

**没有变化**

- JDK 17、Flink 1.20.5、Nginx 1.30.8、前端 Node 构建版本
- MySQL 表结构（不要重跑 `mysql_clklog.sql`）
- `log_analysis` 及原有汇总表的结构
- Docker 编排文件、`.env` 的键、`clklog_dc_config/`（只需把 `CLKLOG_VER` 改为 `v1.6.0`）
- 排除 IP、排除 URL 参数的行为

**统计口径（升级后的新数据）**

已经写进 `log_analysis` 的历史数据不会重算，也不会搬到机器人表。因此：

- 升级前已经入库的爬虫、脚本流量，仍留在原有报表里。
- 升级之后，搜索引擎蜘蛛、AI 爬虫、脚本客户端、无头浏览器，以及命中排除 UA 的事件，不再进入常规统计。
- 「机器人分析」里的真人数字来自原有流量汇总。跨过升级时点的日期范围，会同时包含「升级前未拆分的流量」和「升级后已拆分的真人流量」。

搜索引擎 / AI 的 IP 库是可选项。库为空或 IP 未命中时，只表示**尚未验证**，不会把已经按 UA 判成机器人的事件改回真人。

## 二、升级需要做什么

| 部署方式 | 需要做什么 |
| --- | --- |
| Docker 快速模式 | 修改 `.env` 中的版本号，先启动 `clklog-init` 并确认新表已建好，再启动其余服务 |
| Docker 标准模式 | 同上；另需关注 Flink 作业从 v1.5.0 checkpoint 恢复 |
| 源码部署 | 替换 api、receiver、processing、前端；执行 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)，把同目录 8 个 `bot_*.sql` 放入 `clklog-init` 工作目录，并在 `application.yml` 里追加 8 个机器人汇总任务。不要用全新安装的 `init/scripts` 整目录覆盖 |

升级步骤、注意事项和回滚方法，请参阅 **[升级操作手册](upgrade.md)**。

---

## 附录：技术变更明细（供开发与运维参考）

### A. 版本对照

| 组件 | v1.5.0 | v1.6.0 |
| --- | --- | --- |
| JDK / Flink / Nginx / 前端构建 | JDK 17、Flink 1.20.5、Nginx 1.30.8、Node `^22.18.0 \|\| >=24.12.0` | **不变** |
| Yauaa | `7.26.1` | **`8.3.0`** |
| 公共模块 | `clklog-core` 提供日志模型 | **另提供 UA 流量识别**，`clklog-api` 开始依赖该模块 |
| ClickHouse | 仅 `log_analysis` 及原汇总表 | **新增 `log_analysis_bot` 与 8 张 `bot_*_bydate` 表** |
| MySQL | 无结构变更 | **无结构变更** |

### B. 识别规则

规则在 `clklog-core` 的 `UaTrafficClassifier` 中，接收端和 Flink 各调用一次，单条事件实时判定，不看 PV 或会话次数。

命中任一原因即写入机器人表，分类按下面的优先级只取一个：

| 分类 | 标识 | 判定要点 |
| --- | --- | --- |
| AI 爬虫 | `ai_crawler` | Meta、字节、Anthropic、OpenAI、Perplexity、DeepSeek、Common Crawl、Amazon、Mistral、Applebot-Extended 等 UA |
| 搜索引擎 | `search_engine` | 百度、谷歌、必应、360、搜狗、Yandex、神马、DuckDuckGo、苹果、华为、Brave |
| 无头浏览器 | `headless_browser` | HeadlessChrome、通用 headless、Lightpanda、PhantomJS |
| 脚本爬虫 | `script_crawler` | 安全扫描、curl/wget、各语言 HTTP 客户端、SEO 工具、社交预览、监控与归档 |
| 未知/可疑 | `other` | 排除 UA 黑名单、Yauaa 的 Robot/Hacker 设备或客户端类型、攻击载荷 UA |

AI 规则先于搜索引擎，避免 `Applebot-Extended` 被算成普通 Applebot。IP 校验只针对当前命中的那一家，结果写入 `search_engine_verify_status` 或 `ai_verify_status`，不改变分流。

排除 IP、超时、空 ID 等原有丢弃条件保持不变。

### C. 后端

- `clklog-receiver`（快速模式直写 ClickHouse）、`clklog-processing`（标准模式）在入库前分流。机器人行额外写入 `is_bot`、`bot_score`、`bot_reason`、`device_class`、`agent_class`、`search_engine_verify_status`、`ai_verify_status`、`bot_category`、`bot_subcategory`。
- 两个写入端启动时都会检查 `log_analysis_bot`：普通表的每一列都必须存在于机器人表，且机器人表必须带有上述识别列。表不存在时，快速模式的 receiver 无法完成启动；标准模式的 Flink 作业在打开 ClickHouse Sink 时失败。
- 搜索引擎 / AI 的 IP 库为 Redis Hash，默认键 `ClkLog:Traffic:SearchEngineIpLibrary`。field 为 `引擎或厂商|cidr`，value 为 JSON，包含 `engine`、`cidr`、`source`、`verified_at`、`expires_at`、`library_version`。时间为毫秒时间戳，单 IP 写成 `/32` 或 `/128`。本版本不提供 DNS 验证，也不自动维护这个库。
- 接收端默认约 60 秒刷新一次 IP 库（沿用旧的 `application.yml`、未写 `traffic.search-engine-ip-refresh-ms` 时为 10 分钟）。处理端固定每 60 秒刷新。识别单条事件时只读内存快照。
- `clklog-api` 新增 `/bot/*` 查询，以及 `/download/exportEnginePageDetail`、`/download/exportAiPageDetail`、`/download/exportBotIpDetail`。单次导出行数默认 5000，可用环境变量 `CLKLOG_BOT_EXPORT_MAXROWS` 覆盖。
- 全新安装仍使用 `clklog-init/scripts/init.sql`，其中已包含机器人建表语句（均为 `IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`）和 8 个按分钟执行的汇总脚本。
- 已有环境升级不要覆盖这份完整脚本。建表使用 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)，汇总计算使用同目录下的 8 个 `bot_*.sql`。这些语句不迁移历史数据，也不会清空已有表。

### D. 前端

- 静态路由新增 `/botAnalysis`，菜单名「机器人分析」。
- 全局设置、项目管理中，原「排除的 UA」文案改为「机器人用户代理列表」：命中后写入机器人表，不进入常规统计。配置项字段名仍是 `excludedUa`，已保存的规则可以继续使用。
- `config.js` 没有新增必填项，升级时继续沿用现有文件。

### E. Docker 部署包

编排文件、`.env` 键和 `clklog_dc_config/` 与 v1.5.0 相同。业务镜像 tag 改为 `v1.6.0` 后，新的建表脚本和识别代码随 `init`、`receiver`、`api`、`processing`、`ui` 镜像生效。

`clklog-manage` 源码无变更。

源码仓 `deploy/compose-template/README.md` 补充了分流说明。已有环境的建表脚本在 [scripts/upgrade_v1.6.0.sql](scripts/upgrade_v1.6.0.sql)。全新安装仍由 `clklog-init` 启动时执行 `clklog/clklog-init/scripts/init.sql`。
