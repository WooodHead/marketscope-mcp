-- MarketScope MCP API key 与每日调用量表（所有查询条件均有对应索引或主键覆盖）
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  email TEXT NOT NULL,
  plan_slug TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  total_calls INTEGER NOT NULL DEFAULT 0,
  pack_quota INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_api_keys_account_status ON api_keys (account_id, status);

CREATE TABLE IF NOT EXISTS usage_daily (
  subject_key TEXT NOT NULL,
  day_utc TEXT NOT NULL,
  tier TEXT NOT NULL,
  call_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (subject_key, day_utc)
);

CREATE INDEX IF NOT EXISTS idx_usage_daily_day_tier ON usage_daily (day_utc, tier);
