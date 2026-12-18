-- v1.5.0 → v1.6.0 ClickHouse 增量脚本，仅供已有环境升级。
-- 全新安装请使用 clklog-init/scripts/init.sql，不要执行本文件。
-- 不迁移历史数据，不修改 log_analysis 及原有汇总表。
-- clickhouse-client 需要加上 --multiquery。

-- 机器人事件表：log_analysis 克隆 + 机器人判定/分类列。
-- 浏览器/操作系统复用 browser/os 列；搜索引擎/AI厂商由 bot_category/bot_subcategory 承载。
CREATE TABLE IF NOT EXISTS log_analysis_bot AS log_analysis;

ALTER TABLE log_analysis_bot
    ADD COLUMN IF NOT EXISTS is_bot UInt8 DEFAULT 1,
    ADD COLUMN IF NOT EXISTS bot_score UInt8 DEFAULT 100,
    ADD COLUMN IF NOT EXISTS bot_reason Array(String),
    ADD COLUMN IF NOT EXISTS device_class String,
    ADD COLUMN IF NOT EXISTS agent_class String,
    ADD COLUMN IF NOT EXISTS search_engine_verify_status String,
    ADD COLUMN IF NOT EXISTS ai_verify_status String,
    ADD COLUMN IF NOT EXISTS bot_category String DEFAULT '',
    ADD COLUMN IF NOT EXISTS bot_subcategory String DEFAULT '';

