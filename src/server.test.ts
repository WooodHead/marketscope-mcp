import { describe, expect, it } from "vitest";
import { isBotUserAgent, recordFunnelEvent, sha256Hex } from "./auth";
import worker, { handleMcpRpc, toCsv, TOOL_DEFINITIONS, type Env } from "./index";

function makeMockD1() {
  const usage = new Map<string, number>();
  const keys = new Map<string, Record<string, unknown>>();
  const funnel = new Map<string, number>();
  return {
    _usage: usage,
    _keys: keys,
    _funnel: funnel,
    prepare(sql: string) {
      let bound: unknown[] = [];
      return {
        bind(...args: unknown[]) {
          bound = args;
          return this;
        },
        async first<T>() {
          if (sql.includes("FROM api_keys WHERE key_hash")) {
            return (keys.get(String(bound[0])) as T) ?? null;
          }
          if (sql.includes("SUM(call_count)")) {
            const prefix = String(bound[0]);
            const minDay = String(bound[1]);
            let sum = 0;
            for (const [k, v] of usage.entries()) {
              const [sub, d] = k.split("|");
              if (sub === prefix && d >= minDay) sum += v;
            }
            return { used: sum } as T;
          }
          if (sql.includes("SELECT call_count FROM usage_daily")) {
            const val = usage.get(`${bound[0]}|${bound[1]}`) ?? 0;
            return { call_count: val } as T;
          }
          return null;
        },
        async run() {
          if (sql.includes("INSERT INTO usage_daily")) {
            const k = `${bound[0]}|${bound[1]}`;
            usage.set(k, (usage.get(k) ?? 0) + 1);
          }
          if (sql.includes("INSERT INTO funnel_daily")) {
            const k = `${bound[0]}|${bound[1]}`;
            funnel.set(k, (funnel.get(k) ?? 0) + 1);
          }
          if (sql.includes("UPDATE api_keys SET total_calls")) {
            for (const row of keys.values()) {
              if (row.id === bound[1]) {
                row.total_calls = Number(row.total_calls || 0) + 1;
              }
            }
          }
          return { success: true };
        },
        async all<T>() {
          return { results: [] as T[] };
        },
      };
    },
    async batch(stmts: Array<{ run: () => Promise<unknown> }>) {
      for (const s of stmts) await s.run();
      return [];
    },
  } as unknown as D1Database & {
    _usage: Map<string, number>;
    _keys: Map<string, Record<string, unknown>>;
    _funnel: Map<string, number>;
  };
}

function makeReq(ip = "203.0.113.10", authHeader?: string) {
  const headers: Record<string, string> = { "cf-connecting-ip": ip };
  if (authHeader) headers.Authorization = authHeader;
  return new Request("https://marketscope.windseed.app/mcp", { method: "POST", headers });
}

describe("MarketScope MCP protocol & tools", () => {
  it("handles initialize, notifications/initialized, ping, and tools/list", async () => {
    const init = await handleMcpRpc(
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } },
      makeReq(),
      {},
    );
    expect(init.status).toBe(200);
    const initJson = (await init.json()) as { result: { serverInfo: { name: string } } };
    expect(initJson.result.serverInfo.name).toBe("marketscope-mcp");

    const notif = await handleMcpRpc({ jsonrpc: "2.0", method: "notifications/initialized" }, makeReq(), {});
    expect(notif.status).toBe(202);

    const ping = await handleMcpRpc({ jsonrpc: "2.0", id: 2, method: "ping" }, makeReq(), {});
    expect(ping.status).toBe(200);

    const list = await handleMcpRpc({ jsonrpc: "2.0", id: 3, method: "tools/list" }, makeReq(), {});
    const listJson = (await list.json()) as { result: { tools: typeof TOOL_DEFINITIONS } };
    expect(listJson.result.tools).toHaveLength(6);
    // 校验所有工具均包含标题与只读安全说明
    for (const tool of listJson.result.tools) {
      expect(tool.title.length).toBeGreaterThan(0);
      expect(tool.annotations.title).toBe(tool.title);
      expect(tool.annotations.readOnlyHint).toBe(true);
      expect(tool.annotations.destructiveHint).toBe(false);
      expect(tool.annotations.idempotentHint).toBe(true);
      expect(tool.annotations.openWorldHint).toBe(true);
    }
  });

  it("redacts Pro fields on Free tier and filters blocked CN platforms", async () => {
    const capturedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      capturedUrls.push(url);
      if (url.includes("digital.windtask.com/api/products")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "gumroad:1", platform: "gumroad", region: "global", title: "Notion OS", priceUsd: 29, estRevenueUsd: 99999, commercialScore: 95 },
              { id: "afdian:2", platform: "afdian", region: "cn", title: "Blocked", priceUsd: 5 },
            ],
          }),
        );
      }
      return new Response(JSON.stringify({ data: [] }));
    };

    const env: Env = { DIGITAL_READ_API_TOKEN: "tok-test", DB: makeMockD1() };
    const res = await handleMcpRpc(
      {
        jsonrpc: "2.0",
        id: 10,
        method: "tools/call",
        params: { name: "search_digital_products", arguments: { query: "notion", limit: 50 } },
      },
      makeReq("198.51.100.1"),
      env,
      mockFetch,
    );
    const body = (await res.json()) as { result: { content: Array<{ text: string }> } };
    const parsed = JSON.parse(body.result.content[0].text);
    expect(parsed.tier).toBe("free");
    expect(parsed.results).toHaveLength(1);
    expect(parsed.results[0].title).toBe("Notion OS");
    expect(parsed.results[0].estRevenueUsd).toBe("[Pro]");
    expect(parsed.results[0].commercialScore).toBe("[Pro]");
    expect(parsed.upgradeNote).toContain("https://marketscope.windseed.app/#pricing");
    expect(capturedUrls[0]).toContain("limit=5");
    expect(capturedUrls[0]).toContain("excludePlatform=afdian");
  });

  it("tracks funnel events, skips bot landing views, and logs guest-checkout clicks before proxying", async () => {
    const db = makeMockD1();
    const env: Env = {
      DB: db,
      WINDSEED_AUTH: {
        fetch: async () => new Response(JSON.stringify({ ok: true, checkoutUrl: "https://checkout.dodopayments.com/test" })),
      } as unknown as Fetcher,
    };

    await recordFunnelEvent(env, "landing_view", new Request("https://marketscope.windseed.app/", { headers: { "user-agent": "curl/8.0" } }));
    await recordFunnelEvent(env, "landing_view", new Request("https://marketscope.windseed.app/", { headers: { "user-agent": "Mozilla/5.0" } }));
    const entries = [...db._funnel.entries()];
    expect(entries.some(([k, v]) => k.endsWith("|landing_view") && v === 1)).toBe(true);

    const checkoutRes = await worker.fetch(
      new Request("https://marketscope.windseed.app/api/account/guest-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "marketscope-mcp", planSlug: "pro" }),
      }),
      env,
    );
    expect(checkoutRes.status).toBe(200);
    expect([...db._funnel.entries()].some(([k, v]) => k.endsWith("|checkout_click_pro") && v === 1)).toBe(true);

    expect(isBotUserAgent("Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)")).toBe(true);
    expect(isBotUserAgent("facebookexternalhit/1.1")).toBe(true);
    expect(isBotUserAgent("GlamaBot/1.0")).toBe(true);
    expect(isBotUserAgent("curl/8.0.1")).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0")).toBe(false);
  });

  it("forces searchMode=contains for Google Play queries", async () => {
    const capturedUrls: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      capturedUrls.push(String(input));
      return new Response(
        JSON.stringify({
          data: [{ appId: "com.example.invoice", name: "Invoice Pro", ratingValue: 4.7, ratingCount: 1200, isPaid: false, hasInAppPurchases: true }],
        }),
      );
    };
    const res = await handleMcpRpc(
      {
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: { name: "search_app_store_and_play", arguments: { store: "google_play", query: "invoice", limit: 3 } },
      },
      makeReq("198.51.100.2"),
      { DB: makeMockD1() },
      mockFetch,
    );
    expect(capturedUrls[0]).toContain("searchMode=contains");
    const body = (await res.json()) as { result: { content: Array<{ text: string }> } };
    const parsed = JSON.parse(body.result.content[0].text);
    expect(parsed.results[0].packageId).toBe("com.example.invoice");
  });

  it("covers trending, saas pricing, competitors, and chrome extensions", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/api/trending")) {
        return new Response(JSON.stringify({ movers: [{ id: "gumroad:9", platform: "gumroad", title: "Hot Pack", deltaSales: 12, deltaRevenueUsd: 500 }] }));
      }
      if (url.includes("pricing.windseed.app/api/products?")) {
        return new Response(JSON.stringify({ data: [{ domain: "ahrefs.com", name: "Ahrefs", price: { start: { v: "$129/mo" }, free: { v: false } }, traffic: { bestRank: 800 } }] }));
      }
      if (url.includes("pricing.windseed.app/api/products/ahrefs.com")) {
        return new Response(JSON.stringify({ product: { domain: "ahrefs.com", name: "Ahrefs", price: { start: { v: "$129/mo" } }, traffic: { bestRank: 800 } }, similar: [{ domain: "semrush.com", name: "Semrush", price: { start: { v: "$139/mo" } }, traffic: { bestRank: 600 } }] }));
      }
      if (url.includes("crx.windseed.app/api/v1/extensions")) {
        return new Response(JSON.stringify({ data: [{ extensionId: "a".repeat(32), name: "Shotter", usersCount: 50000, ratingValue: 4.8, ratingCount: 400, isPaid: false }] }));
      }
      return new Response(JSON.stringify({}));
    };

    const env: Env = { DIGITAL_READ_API_TOKEN: "d", PRICING_READ_API_TOKEN: "p", DB: makeMockD1() };

    const t1 = await handleMcpRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_trending_digital_products", arguments: { mode: "movers" } } }, makeReq("198.51.100.3"), env, mockFetch);
    expect(JSON.parse(((await t1.json()) as { result: { content: Array<{ text: string }> } }).result.content[0].text).results[0].title).toBe("Hot Pack");

    const t2 = await handleMcpRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_saas_pricing", arguments: { query: "seo" } } }, makeReq("198.51.100.4"), env, mockFetch);
    expect(JSON.parse(((await t2.json()) as { result: { content: Array<{ text: string }> } }).result.content[0].text).results[0].domain).toBe("ahrefs.com");

    const t3 = await handleMcpRpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_saas_competitors", arguments: { domain: "https://www.ahrefs.com/pricing" } } }, makeReq("198.51.100.5"), env, mockFetch);
    expect(JSON.parse(((await t3.json()) as { result: { content: Array<{ text: string }> } }).result.content[0].text).results.similar[0].domain).toBe("semrush.com");

    const t4 = await handleMcpRpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "search_chrome_extensions", arguments: { query: "screenshot" } } }, makeReq("198.51.100.6"), env, mockFetch);
    expect(JSON.parse(((await t4.json()) as { result: { content: Array<{ text: string }> } }).result.content[0].text).results[0].name).toBe("Shotter");
  });

  it("enforces 2/day Free limit and returns upgrade message on call #3", async () => {
    const db = makeMockD1();
    const mockFetch: typeof fetch = async () => new Response(JSON.stringify({ data: [] }));
    const env: Env = { DB: db, DIGITAL_READ_API_TOKEN: "d" };
    for (let i = 0; i < 2; i++) {
      const r = await handleMcpRpc(
        { jsonrpc: "2.0", id: i, method: "tools/call", params: { name: "search_digital_products", arguments: { query: "ai" } } },
        makeReq("192.0.2.55"),
        env,
        mockFetch,
      );
      const j = (await r.json()) as { result: { content: Array<{ text: string }> } };
      expect(JSON.parse(j.result.content[0].text).limitReached).toBeUndefined();
    }
    const r3 = await handleMcpRpc(
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search_digital_products", arguments: { query: "ai" } } },
      makeReq("192.0.2.55"),
      env,
      mockFetch,
    );
    const j3 = (await r3.json()) as { result: { content: Array<{ text: string }> } };
    expect(JSON.parse(j3.result.content[0].text).limitReached).toBe(true);
  });

  it("rejects unknown tools and invalid JSON-RPC version", async () => {
    const bad = await handleMcpRpc({ jsonrpc: "1.0", id: 1, method: "ping" }, makeReq(), {});
    expect(((await bad.json()) as { error: { code: number } }).error.code).toBe(-32600);

    const unk = await handleMcpRpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "nope" } }, makeReq(), {});
    expect(((await unk.json()) as { error: { code: number } }).error.code).toBe(-32602);
  });

  it("serves valid OpenAPI 3.1, REST /api/v1/query, and Pro-gated RFC-4180 CSV export", async () => {
    const oaRes = await worker.fetch(new Request("https://marketscope.windseed.app/openapi.json"), {});
    expect(oaRes.status).toBe(200);
    const oa = (await oaRes.json()) as { openapi: string; paths: Record<string, unknown> };
    expect(oa.openapi).toBe("3.1.0");
    expect(oa.paths["/api/v1/query"]).toBeTruthy();
    expect(oa.paths["/api/export.csv"]).toBeTruthy();

    expect(toCsv([{ title: 'A, "B"', note: "line1\nline2", price: 19 }])).toBe(
      'title,note,price\r\n"A, ""B""","line1\nline2",19\r\n',
    );

    const db = makeMockD1();
    const plainKey = `ms_live_${"a".repeat(32)}`;
    const keyHash = await sha256Hex(plainKey);
    db._keys.set(keyHash, {
      id: "k1",
      account_id: "u1",
      email: "buyer@example.com",
      plan_slug: "pro",
      key_prefix: "ms_live_aaaa...aaaa",
      status: "active",
      total_calls: 0,
      pack_quota: 0,
      created_at: "2026-12-29T00:00:00Z",
      last_used_at: null,
    });
    const env: Env = { DB: db, DIGITAL_READ_API_TOKEN: "tok-test" };

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          data: [
            {
              id: "gumroad:1",
              platform: "gumroad",
              region: "global",
              title: 'Notion, "Pro" Kit',
              priceUsd: 49,
              estRevenueUsd: 99999,
              commercialScore: 92,
            },
          ],
        }),
      )) as typeof fetch;
    try {
      const restRes = await worker.fetch(
        new Request("https://marketscope.windseed.app/api/v1/query", {
          method: "POST",
          headers: { "Content-Type": "application/json", "cf-connecting-ip": "198.51.100.99" },
          body: JSON.stringify({ tool: "search_digital_products", arguments: { query: "notion" } }),
        }),
        env,
      );
      expect(restRes.status).toBe(200);
      const restJson = (await restRes.json()) as { ok: boolean; results: Array<{ estRevenueUsd: unknown }> };
      expect(restJson.ok).toBe(true);
      expect(restJson.results[0].estRevenueUsd).toBe("[Pro]");

      const guestCsv = await worker.fetch(
        new Request("https://marketscope.windseed.app/api/export.csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tool: "search_digital_products", arguments: { query: "notion" } }),
        }),
        env,
      );
      expect(guestCsv.status).toBe(402);
      expect([...db._funnel.entries()].some(([k, v]) => k.endsWith("|csv_export_upsell") && v === 1)).toBe(true);

      const proCsv = await worker.fetch(
        new Request("https://marketscope.windseed.app/api/export.csv", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${plainKey}` },
          body: JSON.stringify({ tool: "search_digital_products", arguments: { query: "notion" } }),
        }),
        env,
      );
      expect(proCsv.status).toBe(200);
      expect(proCsv.headers.get("content-type")).toContain("text/csv");
      const csvText = await proCsv.text();
      expect(csvText).toContain('"Notion, ""Pro"" Kit"');
      expect(csvText).toContain("99999");
      expect([...db._funnel.entries()].some(([k, v]) => k.endsWith("|csv_export_pro") && v === 1)).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }

    const html = await (await worker.fetch(new Request("https://marketscope.windseed.app/"), {})).text();
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    expect(() => new Function(scriptMatch![1])).not.toThrow();
  });

  it("emits canonical, OpenGraph, valid JSON-LD, accurate privacy quota, and Markdown links in llms.txt", async () => {
    const landing = await (await worker.fetch(new Request("https://marketscope.windseed.app/"), {})).text();
    expect(landing).toContain('<link rel="canonical" href="https://marketscope.windseed.app/" />');
    expect(landing).toContain('property="og:title"');
    expect(landing).toContain('property="og:description"');
    expect(landing).toContain('name="twitter:card"');
    const jsonLdMatch = landing.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(jsonLdMatch).toBeTruthy();
    const jsonLd = JSON.parse(jsonLdMatch![1]) as { "@type": string; offers: Array<{ price: string }> };
    expect(jsonLd["@type"]).toBe("SoftwareApplication");
    expect(jsonLd.offers.length).toBe(3);

    const privacy = await (await worker.fetch(new Request("https://marketscope.windseed.app/privacy"), {})).text();
    expect(privacy).toContain('<link rel="canonical" href="https://marketscope.windseed.app/privacy" />');
    expect(privacy).toContain("2-call daily quota");
    expect(privacy).not.toContain("10-call daily quota");

    const llms = await (await worker.fetch(new Request("https://marketscope.windseed.app/llms.txt"), {})).text();
    expect(llms).toContain("[Homepage & Live Playground](https://marketscope.windseed.app/)");
    expect(llms).toContain("[Apify Store Actors](https://apify.com/windseed)");
  });
});
