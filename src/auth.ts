// MarketScope MCP 鉴权、配额限制、API Key 管理与 WindSeed 账号代理
// 所有 D1 查询均严格命中主键或二级索引，不保存明文 IP 或明文 API Key。

import type { TierKind } from "./clients";

export const PRODUCT_ID = "marketscope-mcp";
export const FREE_DAILY_LIMIT = 2;
export const PACK_QUOTA_CALLS = 500;
export const PRO_MONTHLY_LIMIT = 2000;

export interface ApiKeyRow {
  id: string;
  account_id: string;
  email: string;
  plan_slug: string;
  key_prefix: string;
  status: string;
  total_calls: number;
  pack_quota: number;
  created_at: string;
  last_used_at: string | null;
}

export interface AuthEnv {
  DB?: D1Database;
  WINDSEED_AUTH?: Fetcher;
  WINDSEED_ACCOUNT_ORIGIN?: string;
}

export interface QuotaCheckResult {
  allowed: boolean;
  tier: TierKind;
  subjectKey: string;
  reason?: string;
  remaining?: number;
}

export interface SignedInAccount {
  id: string;
  email: string;
  planSlug: string | null;
  active: boolean;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function extractApiKey(request: Request): string | null {
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.match(/^Bearer\s+(ms_live_[a-f0-9]{16,128})$/i);
  if (bearer) return bearer[1];
  try {
    const url = new URL(request.url);
    const param = (url.searchParams.get("key") || "").trim();
    if (/^ms_live_[a-f0-9]{16,128}$/i.test(param)) return param;
  } catch {
    // 忽略非法 URL
  }
  return null;
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function monthStartUtc(): string {
  return `${todayUtc().slice(0, 7)}-01`;
}

export async function generateApiKey(): Promise<{ plain: string; prefix: string; hash: string }> {
  const rand = new Uint8Array(32);
  crypto.getRandomValues(rand);
  const hex = [...rand].map((b) => b.toString(16).padStart(2, "0")).join("");
  const plain = `ms_live_${hex}`;
  const prefix = `${plain.slice(0, 14)}...${plain.slice(-4)}`;
  const hash = await sha256Hex(plain);
  return { plain, prefix, hash };
}

/** 校验调用者身份并扣减配额（无 Key 走免费 IP 每日 10 次上限；有有效 Key 走付费配额） */
export async function authorizeAndConsumeCall(request: Request, env: AuthEnv): Promise<QuotaCheckResult> {
  const rawKey = extractApiKey(request);
  const day = todayUtc();
  const now = new Date().toISOString();

  if (rawKey) {
    if (!env.DB) {
      return {
        allowed: false,
        tier: "free",
        subjectKey: "invalid_key",
        reason: "API key verification database is unavailable.",
      };
    }
    const keyHash = await sha256Hex(rawKey);
    const row = await env.DB.prepare(
      `SELECT id, account_id, email, plan_slug, key_prefix, status, total_calls, pack_quota, created_at, last_used_at
       FROM api_keys WHERE key_hash = ? LIMIT 1`,
    )
      .bind(keyHash)
      .first<ApiKeyRow>();

    if (!row || row.status !== "active") {
      return {
        allowed: false,
        tier: "free",
        subjectKey: "invalid_key",
        reason: "Invalid or revoked API key. Generate a fresh key at https://marketscope.windseed.app/account.",
      };
    }

    const tier: TierKind = row.plan_slug === "pro" ? "pro" : "pack";
    const subjectKey = `key:${row.id}`;

    if (tier === "pack") {
      const quota = row.pack_quota > 0 ? row.pack_quota : PACK_QUOTA_CALLS;
      if (row.total_calls >= quota) {
        return {
          allowed: false,
          tier: "pack",
          subjectKey,
          remaining: 0,
          reason: `Credit pack exhausted (${quota} calls used). Top up or upgrade to Pro Monthly ($19/mo for 2,000 calls) at https://marketscope.windseed.app/#pricing.`,
        };
      }
      await env.DB.batch([
        env.DB.prepare(`UPDATE api_keys SET total_calls = total_calls + 1, last_used_at = ? WHERE id = ?`).bind(now, row.id),
        env.DB.prepare(
          `INSERT INTO usage_daily (subject_key, day_utc, tier, call_count, updated_at)
           VALUES (?, ?, ?, 1, ?)
           ON CONFLICT(subject_key, day_utc)
           DO UPDATE SET call_count = call_count + 1, updated_at = excluded.updated_at`,
        ).bind(subjectKey, day, tier, now),
      ]);
      return { allowed: true, tier: "pack", subjectKey, remaining: quota - row.total_calls - 1 };
    }

    // 月付订阅按自然月累计调用上限（2,000 次/月），命中 PRIMARY KEY 前缀
    const monthStart = monthStartUtc();
    const monthly = await env.DB.prepare(
      `SELECT COALESCE(SUM(call_count), 0) AS used
       FROM usage_daily WHERE subject_key = ? AND day_utc >= ?`,
    )
      .bind(subjectKey, monthStart)
      .first<{ used: number }>();
    const used = Number(monthly?.used ?? 0);
    if (used >= PRO_MONTHLY_LIMIT) {
      return {
        allowed: false,
        tier: "pro",
        subjectKey,
        remaining: 0,
        reason: `Monthly Pro quota reached (${PRO_MONTHLY_LIMIT} calls). Need bulk exports (10,000+ rows)? Use https://apify.com/windseed.`,
      };
    }
    await env.DB.batch([
      env.DB.prepare(`UPDATE api_keys SET total_calls = total_calls + 1, last_used_at = ? WHERE id = ?`).bind(now, row.id),
      env.DB.prepare(
        `INSERT INTO usage_daily (subject_key, day_utc, tier, call_count, updated_at)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(subject_key, day_utc)
         DO UPDATE SET call_count = call_count + 1, updated_at = excluded.updated_at`,
      ).bind(subjectKey, day, tier, now),
    ]);
    return { allowed: true, tier: "pro", subjectKey, remaining: PRO_MONTHLY_LIMIT - used - 1 };
  }

  // 免费调用按 IP 哈希计数（不存明文 IP）
  const rawIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
  const ipHash = await sha256Hex(`ms_free:${rawIp}`);
  const subjectKey = `ip:${ipHash.slice(0, 24)}`;

  if (!env.DB) {
    return { allowed: true, tier: "free", subjectKey, remaining: FREE_DAILY_LIMIT - 1 };
  }

  const row = await env.DB.prepare(`SELECT call_count FROM usage_daily WHERE subject_key = ? AND day_utc = ? LIMIT 1`)
    .bind(subjectKey, day)
    .first<{ call_count: number }>();
  const used = Number(row?.call_count ?? 0);
  if (used >= FREE_DAILY_LIMIT) {
    return {
      allowed: false,
      tier: "free",
      subjectKey,
      remaining: 0,
      reason: `Free daily limit reached (${FREE_DAILY_LIMIT} calls/day). Unlock 50 rows/call, revenue estimates, tech stack & review mining with a Pro API key ($19 for 500 calls or $19/mo for 2,000 calls, 14-day refund guarantee) at https://marketscope.windseed.app/#pricing.`,
    };
  }

  await env.DB.prepare(
    `INSERT INTO usage_daily (subject_key, day_utc, tier, call_count, updated_at)
     VALUES (?, ?, 'free', 1, ?)
     ON CONFLICT(subject_key, day_utc)
     DO UPDATE SET call_count = call_count + 1, updated_at = excluded.updated_at`,
  )
    .bind(subjectKey, day, now)
    .run();

  return { allowed: true, tier: "free", subjectKey, remaining: FREE_DAILY_LIMIT - used - 1 };
}

/** 统一转发账号与结账接口到主站 WINDSEED_AUTH 服务绑定 */
export async function proxyToWindseedAuth(env: AuthEnv, req: Request, subPath: string): Promise<Response> {
  if (!env.WINDSEED_AUTH) {
    return new Response(JSON.stringify({ ok: false, error: "auth_service_unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
  const url = new URL(req.url);
  const target = new URL(subPath + url.search, env.WINDSEED_ACCOUNT_ORIGIN || "https://windseed.app");
  const headers = new Headers(req.headers);
  headers.set("host", target.host);
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: "manual",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }
  return env.WINDSEED_AUTH.fetch(new Request(target.toString(), init));
}

export async function fetchSignedInAccount(env: AuthEnv, req: Request): Promise<SignedInAccount | null> {
  const cookie = req.headers.get("cookie") || "";
  if (!cookie.includes("ws_session=") || !env.WINDSEED_AUTH) return null;
  try {
    const origin = new URL(req.url).origin;
    const res = await proxyToWindseedAuth(
      env,
      new Request(`${origin}/api/account/me?productId=${PRODUCT_ID}`, { headers: { cookie } }),
      "/api/account/me",
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      ok?: boolean;
      account?: { id?: string; email?: string };
      membership?: { planSlug?: string; active?: boolean } | null;
    };
    if (!data.ok || !data.account?.id || !data.account?.email) return null;
    return {
      id: data.account.id,
      email: data.account.email,
      planSlug: data.membership?.planSlug ?? null,
      active: Boolean(data.membership?.active),
    };
  } catch {
    return null;
  }
}

export type FunnelEventName =
  | "landing_view"
  | "playground_run"
  | "mcp_call_free"
  | "mcp_call_pro"
  | "mcp_quota_blocked"
  | "checkout_click_pack"
  | "checkout_click_pro"
  | "api_v1_call"
  | "csv_export_pro"
  | "csv_export_upsell";

const BOT_UA_RE = /bot|crawler|spider|headless|curl|wget|python|go-http-client|uptime|monitor|slack|discord|twitter|facebook|linkedin|telegram|whatsapp|preview|axios|okhttp|node-fetch|undici|glama|github|datadog|pingdom|censys|shodan|zgrab|petal|bytespider|ahrefs|semrush|gptbot|claudebot/i;

export function isBotUserAgent(ua: string | null): boolean {
  return Boolean(ua && BOT_UA_RE.test(ua));
}

/** 非阻塞记录每日转化漏斗统计（主键 day_utc + event_name，绝不影响业务响应） */
export async function recordFunnelEvent(
  env: AuthEnv,
  eventName: FunnelEventName,
  request?: Request,
): Promise<void> {
  if (!env.DB) return;
  if (eventName === "landing_view" && request && isBotUserAgent(request.headers.get("user-agent"))) {
    return;
  }
  try {
    await env.DB.prepare(
      `INSERT INTO funnel_daily (day_utc, event_name, event_count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(day_utc, event_name)
       DO UPDATE SET event_count = event_count + 1, updated_at = excluded.updated_at`,
    )
      .bind(todayUtc(), eventName, new Date().toISOString())
      .run();
  } catch {
    // 忽略统计写入异常，保障主服务可用
  }
}

export async function listAccountKeys(env: AuthEnv, accountId: string): Promise<Omit<ApiKeyRow, "account_id" | "email">[]> {
  if (!env.DB) return [];
  const res = await env.DB.prepare(
    `SELECT id, plan_slug, key_prefix, status, total_calls, pack_quota, created_at, last_used_at
     FROM api_keys WHERE account_id = ? AND status = 'active' ORDER BY created_at DESC LIMIT 10`,
  )
    .bind(accountId)
    .all<Omit<ApiKeyRow, "account_id" | "email">>();
  return res.results ?? [];
}

/** 校验付费导出权限（优先验证 Bearer API Key，其次验证已登录且持有有效付费权益的会话） */
export async function authorizeProExport(
  request: Request,
  env: AuthEnv,
): Promise<{ ok: true; tier: TierKind } | { ok: false; status: number; error: string; pricingUrl: string }> {
  const pricingUrl = "https://marketscope.windseed.app/#pricing";
  const rawKey = extractApiKey(request);
  if (rawKey) {
    const res = await authorizeAndConsumeCall(request, env);
    if (res.allowed && res.tier !== "free") {
      return { ok: true, tier: res.tier };
    }
    return {
      ok: false,
      status: 402,
      error: res.reason || "Active Credit Pack or Pro Monthly key required for CSV export.",
      pricingUrl,
    };
  }

  const account = await fetchSignedInAccount(env, request);
  if (!account || !account.active) {
    return {
      ok: false,
      status: 402,
      error: "Full 50-row CSV export requires a Credit Pack ($19) or Pro Monthly ($19/mo).",
      pricingUrl,
    };
  }

  const tier: TierKind = account.planSlug === "pro" ? "pro" : "pack";
  const subjectKey = `acct:${account.id}`;
  const day = todayUtc();
  const now = new Date().toISOString();

  if (env.DB) {
    if (tier === "pack") {
      const total = await env.DB.prepare(`SELECT COALESCE(SUM(call_count), 0) AS used FROM usage_daily WHERE subject_key = ?`)
        .bind(subjectKey)
        .first<{ used: number }>();
      if (Number(total?.used ?? 0) >= PACK_QUOTA_CALLS) {
        return { ok: false, status: 402, error: `Credit pack exhausted (${PACK_QUOTA_CALLS} calls).`, pricingUrl };
      }
    } else {
      const monthly = await env.DB.prepare(
        `SELECT COALESCE(SUM(call_count), 0) AS used FROM usage_daily WHERE subject_key = ? AND day_utc >= ?`,
      )
        .bind(subjectKey, monthStartUtc())
        .first<{ used: number }>();
      if (Number(monthly?.used ?? 0) >= PRO_MONTHLY_LIMIT) {
        return { ok: false, status: 402, error: `Monthly Pro quota reached (${PRO_MONTHLY_LIMIT} calls).`, pricingUrl };
      }
    }
    await env.DB.prepare(
      `INSERT INTO usage_daily (subject_key, day_utc, tier, call_count, updated_at)
       VALUES (?, ?, ?, 1, ?)
       ON CONFLICT(subject_key, day_utc)
       DO UPDATE SET call_count = call_count + 1, updated_at = excluded.updated_at`,
    )
      .bind(subjectKey, day, tier, now)
      .run();
  }

  return { ok: true, tier };
}
