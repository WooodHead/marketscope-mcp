-- MarketScope MCP 转化漏斗日汇总表（按 day_utc 与 event_name 主键聚合）
CREATE TABLE IF NOT EXISTS funnel_daily (
  day_utc TEXT NOT NULL,
  event_name TEXT NOT NULL,
  event_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (day_utc, event_name)
);
