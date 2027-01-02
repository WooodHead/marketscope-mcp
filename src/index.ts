// MarketScope MCP 远程服务端（Streamable HTTP + Cloudflare Workers + D1）
// 提供 6 个跨平台商业情报 MCP 工具，支持免费试用与 Dodo 付费 Pro API Key 分层。

import {
  authorizeAndConsumeCall,
  authorizeProExport,
  fetchSignedInAccount,
  generateApiKey,
  listAccountKeys,
  PACK_QUOTA_CALLS,
  PRODUCT_ID,
  proxyToWindseedAuth,
  recordFunnelEvent,
  type AuthEnv,
} from "./auth";
import {
  getSaasCompetitors,
  getTrendingDigitalProducts,
  searchAppStoreAndPlay,
  searchChromeExtensions,
  searchDigitalProducts,
  searchSaasPricing,
  type TierKind,
  type ToolResultPayload,
  type UpstreamEnv,
} from "./clients";
import { renderAccountHtml, renderLandingHtml, renderPrivacyHtml, renderTermsHtml } from "./pages";

export interface Env extends AuthEnv, UpstreamEnv {
  CORE_FEATURE_EVENTS?: AnalyticsEngineDataset;
}

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const SUPPORTED_PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = {
  name: "marketscope-mcp",
  version: "1.1.2",
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
};

// 所有 6 个工具均为只读查询，补充标题与只读安全说明以通过 Claude 连接器目录检查
export const TOOL_DEFINITIONS = [
  {
    name: "search_digital_products",
    title: "Search Digital Products",
    description:
      "Search 475,000+ digital products across 52 international marketplaces (Gumroad, AppSumo, Shopify, Framer, Webflow, JetBrains, Skool, etc.). Free tier returns up to 5 rows; Pro API key unlocks 50 rows, revenue estimates, and commercial scores.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keyword filter (e.g. notion, ai, shopify, invoice)." },
        platforms: {
          type: "array",
          items: { type: "string" },
          description: "Optional marketplace slugs (e.g. gumroad, appsumo, shopify, framer).",
        },
        paidFilter: {
          type: "string",
          enum: ["all", "paid", "free"],
          description: "Filter by paid or free products.",
        },
        minPriceUsd: { type: "number", description: "Minimum price in USD." },
        sort: {
          type: "string",
          enum: ["commercial_desc", "revenue_desc", "sales_desc", "rating_desc", "newest"],
          description: "Sort order (default commercial_desc).",
        },
        limit: { type: "number", description: "Max rows (Free up to 5, Pro up to 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Search Digital Products",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "get_trending_digital_products",
    title: "Get Trending Digital Products & Niches",
    description:
      "Fetch daily trending digital product movers or cross-platform niche opportunity scores across 52 marketplaces. Pro unlocks revenue velocity and opportunity scores.",
    inputSchema: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          enum: ["movers", "niches"],
          description: "movers for rising products, niches for cross-store demand gaps.",
        },
        days: { type: "number", description: "Lookback window in days (1-90, default 14)." },
        platforms: { type: "array", items: { type: "string" } },
        query: { type: "string", description: "Optional niche keyword when mode is niches." },
        limit: { type: "number", description: "Max rows (Free up to 5, Pro up to 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Get Trending Digital Products & Niches",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "search_saas_pricing",
    title: "Search SaaS Pricing & Traffic",
    description:
      "Search 31,600+ commercial SaaS sites with verified pricing pages, billing periods, and traffic ranks. Pro unlocks payment providers, ad pixels, marketing strategies, backlinks, and monthly visits.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keyword filter (e.g. seo, crm, billing, email)." },
        scope: {
          type: "string",
          enum: ["software", "new", "all"],
          description: "Product scope (default software).",
        },
        payment: { type: "string", description: "Payment provider filter (e.g. stripe, paddle, lemon_squeezy)." },
        maxPrice: { type: "number", description: "Maximum starting price in USD." },
        hasFreeTier: { type: "boolean", description: "Filter products with a free tier." },
        sort: {
          type: "string",
          enum: ["traffic_desc", "price_asc", "price_desc", "first"],
        },
        limit: { type: "number", description: "Max rows (Free up to 5, Pro up to 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Search SaaS Pricing & Traffic",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "get_saas_competitors",
    title: "Look Up SaaS Pricing & Competitors",
    description:
      "Look up a SaaS domain's pricing breakdown and closest competitors. Pro unlocks full pricing page evidence snippets, traffic history, payment/marketing stack, and up to 20 competitors.",
    inputSchema: {
      type: "object",
      properties: {
        domain: { type: "string", description: "Public domain name (e.g. ahrefs.com)." },
      },
      required: ["domain"],
      additionalProperties: false,
    },
    annotations: {
      title: "Look Up SaaS Pricing & Competitors",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "search_app_store_and_play",
    title: "Search Apple App Store & Google Play",
    description:
      "Search 5.3M Apple App Store apps and 2.57M Google Play apps with ratings, IAP flags, and pricing. Pro unlocks up to 50 apps, IAP ranges, and Apple 1-star review pain-point extraction.",
    inputSchema: {
      type: "object",
      properties: {
        store: {
          type: "string",
          enum: ["apple", "google_play"],
          description: "Target store (default apple).",
        },
        query: { type: "string", description: "Keyword search (e.g. habit, invoice, scanner)." },
        storefront: { type: "string", description: "2-letter country code for Apple (default us)." },
        isPaid: { type: "boolean", description: "Filter paid vs free apps." },
        hasIap: { type: "boolean", description: "Filter apps with in-app purchases." },
        sort: {
          type: "string",
          enum: ["rating_count_desc", "rating_desc", "updated_desc", "users_desc"],
        },
        appIdForReviews: {
          type: "string",
          description: "Pro only: numeric Apple App Store ID to pull 1-star user pain-point reviews.",
        },
        limit: { type: "number", description: "Max rows (Free up to 5, Pro up to 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Search Apple App Store & Google Play",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "search_chrome_extensions",
    title: "Search Chrome Web Store Extensions",
    description:
      "Search 310,000+ Chrome Web Store extensions with user counts, ratings, and paid status. Pro unlocks 7-day growth signals, opportunity signals, and 1-star user review mining.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keyword filter (e.g. shopify, screenshot, seo)." },
        minUsers: { type: "number", description: "Minimum active users." },
        isPaid: { type: "boolean", description: "Filter paid extensions." },
        sort: {
          type: "string",
          enum: ["users_desc", "rating_desc", "rating_count_desc", "updated_desc"],
        },
        extensionIdForReviews: {
          type: "string",
          description: "Pro only: 32-character Chrome extension ID to extract 1-star reviews.",
        },
        limit: { type: "number", description: "Max rows (Free up to 5, Pro up to 50)." },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Search Chrome Web Store Extensions",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
] as const;

function logAeEvent(env: Env, featureId: string, entryPoint: string, status: "succeeded" | "failed") {
  try {
    env.CORE_FEATURE_EVENTS?.writeDataPoint({
      indexes: ["marketscope-mcp"],
      blobs: [
        crypto.randomUUID(),
        crypto.randomUUID(),
        "MarketScope MCP",
        "mcp_server",
        "1.1.0",
        featureId,
        featureId,
        status,
        "mcp_remote",
        entryPoint,
        "",
        "",
        "en",
        "prod",
      ],
      doubles: [1],
    });
  } catch {
    // 忽略统计异常，绝不影响主响应
  }
}

function csvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  const raw = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replaceAll('"', '""')}"`;
  }
  return raw;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const k of Object.keys(row)) {
      if (!seen.has(k)) {
        seen.add(k);
        headers.push(k);
      }
    }
  }
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => csvCell(row[h])).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

function buildOpenApiSpec() {
  return {
    openapi: "3.1.0",
    info: {
      title: "MarketScope Intelligence API",
      version: "1.1.0",
      description:
        "Live market intelligence across 475k+ digital products (52 stores: Gumroad, AppSumo, Shopify, etc.), 31.6k commercial SaaS pricing pages, 5.3M Apple App Store apps, 2.57M Google Play apps, and 310k Chrome Web Store extensions.",
    },
    servers: [{ url: "https://marketscope.windseed.app" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Optional Pro API key (ms_live_...). Free tier works without auth (2 calls/day, max 5 rows).",
        },
      },
    },
    paths: {
      "/api/v1/query": {
        post: {
          operationId: "queryMarketScope",
          summary: "Query any of the 6 MarketScope intelligence tools",
          security: [{}, { bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["tool"],
                  properties: {
                    tool: {
                      type: "string",
                      enum: TOOL_DEFINITIONS.map((t) => t.name),
                    },
                    arguments: {
                      type: "object",
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Structured query response" },
            "400": { description: "Invalid tool or request payload" },
            "429": { description: "Quota reached" },
          },
        },
      },
      "/api/export.csv": {
        post: {
          operationId: "exportMarketScopeCsv",
          summary: "Export up to 50 full-detail rows as RFC-4180 CSV (Pro key or active account required)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["tool"],
                  properties: {
                    tool: {
                      type: "string",
                      enum: TOOL_DEFINITIONS.map((t) => t.name),
                    },
                    arguments: {
                      type: "object",
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "text/csv download" },
            "402": { description: "Pro API key or Credit Pack required" },
          },
        },
      },
    },
  };
}

const INDEXNOW_KEY = "b7c4e91f2a6d48f09c3b8e1d5f72a401";

function renderLlmsTxt(): string {
  // 使用标准 Markdown 链接组织关键页面与接口，方便 AI 工具和校验脚本直接提取。
  return `# MarketScope MCP & Intelligence API

> Live commercial market intelligence over Streamable HTTP MCP, REST API, OpenAPI 3.1, and Pro 50-row CSV export. Powered by 5 proprietary databases: 475,000+ digital products across 52 stores (Gumroad, AppSumo, Shopify, Framer, Webflow, JetBrains, n8n, etc.), 31,600+ commercial SaaS pricing pages, 5.3M Apple App Store apps, 2.57M Google Play apps, and 310,000+ Chrome Web Store extensions.

## Endpoints & Docs
- [Homepage & Live Playground](https://marketscope.windseed.app/)
- [Remote Streamable HTTP MCP Endpoint](https://marketscope.windseed.app/mcp)
- [REST API Endpoint](https://marketscope.windseed.app/api/v1/query)
- [OpenAPI 3.1 Specification](https://marketscope.windseed.app/openapi.json)
- [CSV Export (Pro/Pack, 50 rows)](https://marketscope.windseed.app/api/export.csv)
- [Pricing ($0 Free 2 calls/day · $19 500-call Pack · $19/mo 2,000 calls)](https://marketscope.windseed.app/#pricing)
- [Account & API Key Management](https://marketscope.windseed.app/account)
- [Glama Connector (Grade A, 6 tools)](https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel)
- Official MCP Registry: io.github.WooodHead/market-intel
- [Source & n8n Templates](https://github.com/WooodHead/marketscope-mcp)

## 6 Live Tools
- search_digital_products: Search 475k+ digital products across 52 international stores (Pro unlocks est. revenue, commercial score, need tags)
- get_trending_digital_products: Daily trending movers and cross-store niche opportunity scores
- search_saas_pricing: Search 31.6k+ commercial SaaS sites with verified pricing pages (Pro unlocks payment stack, ad pixels, traffic & backlinks)
- get_saas_competitors: Look up a SaaS domain's pricing breakdown and closest competitors (Pro unlocks pricing evidence & 20 peers)
- search_app_store_and_play: Search 5.3M Apple App Store and 2.57M Google Play apps (Pro unlocks IAP ranges & 1-star review pain-point extraction)
- search_chrome_extensions: Search 310k+ Chrome Web Store extensions (Pro unlocks 7-day growth signals & negative review mining)

## Bulk Data Exports (10,000+ rows)
- [Apify Store Actors](https://apify.com/windseed)
`;
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

function rpcError(id: string | number | null, code: number, message: string, status = 200): Response {
  return jsonResponse({ jsonrpc: "2.0", id, error: { code, message } }, status);
}

export async function dispatchToolCall(
  toolName: string,
  args: Record<string, unknown>,
  env: Env,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload | null> {
  if (toolName === "search_digital_products") {
    return searchDigitalProducts(args, env, tier, fetchImpl);
  }
  if (toolName === "get_trending_digital_products") {
    return getTrendingDigitalProducts(args, env, tier, fetchImpl);
  }
  if (toolName === "search_saas_pricing") {
    return searchSaasPricing(args, env, tier, fetchImpl);
  }
  if (toolName === "get_saas_competitors") {
    return getSaasCompetitors(args, env, tier, fetchImpl);
  }
  if (toolName === "search_app_store_and_play") {
    return searchAppStoreAndPlay(args, tier, fetchImpl);
  }
  if (toolName === "search_chrome_extensions") {
    return searchChromeExtensions(args, tier, fetchImpl);
  }
  return null;
}

export async function handleMcpRpc(
  req: JsonRpcRequest,
  request: Request,
  env: Env = {},
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const id = req.id === undefined ? null : req.id;
  const method = req.method;

  if (req.jsonrpc !== "2.0" || typeof method !== "string") {
    return rpcError(id, -32600, "Invalid JSON-RPC 2.0 request");
  }

  if (method === "notifications/initialized" || method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === "ping") {
    return jsonResponse({ jsonrpc: "2.0", id, result: {} });
  }

  if (method === "initialize") {
    const clientVersion =
      typeof req.params?.protocolVersion === "string" ? req.params.protocolVersion : SUPPORTED_PROTOCOL_VERSION;
    const protocolVersion =
      clientVersion === "2024-11-05" ||
      clientVersion === "2025-03-26" ||
      clientVersion === "2025-06-18" ||
      clientVersion === "2025-11-25"
        ? clientVersion
        : SUPPORTED_PROTOCOL_VERSION;
    logAeEvent(env, "mcp_initialize", "initialize", "succeeded");
    return jsonResponse(
      {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
        },
      },
      200,
      { "MCP-Protocol-Version": protocolVersion },
    );
  }

  if (method === "tools/list") {
    logAeEvent(env, "mcp_tools_list", "tools_list", "succeeded");
    return jsonResponse({ jsonrpc: "2.0", id, result: { tools: TOOL_DEFINITIONS } });
  }

  if (method === "tools/call") {
    const params = req.params ?? {};
    const toolName = typeof params.name === "string" ? params.name : "";
    const args =
      params.arguments && typeof params.arguments === "object"
        ? (params.arguments as Record<string, unknown>)
        : {};

    const known = TOOL_DEFINITIONS.some((t) => t.name === toolName);
    if (!known) {
      return rpcError(id, -32602, `Unknown tool: ${toolName}`);
    }

    const quota = await authorizeAndConsumeCall(request, env);
    if (!quota.allowed) {
      logAeEvent(env, "mcp_quota_blocked", toolName, "failed");
      await recordFunnelEvent(env, "mcp_quota_blocked");
      return jsonResponse({
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  limitReached: true,
                  tier: quota.tier,
                  message: quota.reason,
                  pricingUrl: "https://marketscope.windseed.app/#pricing",
                  accountUrl: "https://marketscope.windseed.app/account",
                },
                null,
                2,
              ),
            },
          ],
          isError: false,
        },
      });
    }

    const out = await dispatchToolCall(toolName, args, env, quota.tier, fetchImpl);
    if (!out) return rpcError(id, -32602, `Unknown tool: ${toolName}`);
    logAeEvent(env, "mcp_tool_call", toolName, out.isError ? "failed" : "succeeded");
    await recordFunnelEvent(env, quota.tier === "free" ? "mcp_call_free" : "mcp_call_pro");
    return jsonResponse({
      jsonrpc: "2.0",
      id,
      result: {
        content: [{ type: "text", text: out.text }],
        isError: Boolean(out.isError),
      },
    });
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/health") {
      return jsonResponse({
        ok: true,
        server: SERVER_INFO.name,
        version: SERVER_INFO.version,
        tools: TOOL_DEFINITIONS.length,
      });
    }

    if (url.pathname === "/openapi.json") {
      return jsonResponse(buildOpenApiSpec(), 200, { "Cache-Control": "public, max-age=300" });
    }

    if (url.pathname === "/api/v1/query") {
      let tool = "";
      let args: Record<string, unknown> = {};
      if (request.method === "GET") {
        tool = (url.searchParams.get("tool") || "").trim();
        const q = url.searchParams.get("query");
        const domain = url.searchParams.get("domain");
        const store = url.searchParams.get("store");
        const limitRaw = url.searchParams.get("limit");
        if (q) args.query = q;
        if (domain) args.domain = domain;
        if (store) args.store = store;
        if (limitRaw && Number.isFinite(Number(limitRaw))) args.limit = Number(limitRaw);
      } else if (request.method === "POST") {
        let body: { tool?: string; arguments?: Record<string, unknown> };
        try {
          body = (await request.json()) as { tool?: string; arguments?: Record<string, unknown> };
        } catch {
          return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
        }
        tool = typeof body.tool === "string" ? body.tool : "";
        args = body.arguments && typeof body.arguments === "object" ? body.arguments : {};
      } else {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, { Allow: "GET, POST, OPTIONS" });
      }
      if (!TOOL_DEFINITIONS.some((t) => t.name === tool)) {
        return jsonResponse({ ok: false, error: `Unknown tool: ${tool}` }, 400);
      }
      const quota = await authorizeAndConsumeCall(request, env);
      if (!quota.allowed) {
        await recordFunnelEvent(env, "mcp_quota_blocked");
        return jsonResponse(
          {
            ok: false,
            limitReached: true,
            tier: quota.tier,
            error: quota.reason,
            pricingUrl: "https://marketscope.windseed.app/#pricing",
          },
          429,
        );
      }
      const out = await dispatchToolCall(tool, args, env, quota.tier);
      await recordFunnelEvent(env, "api_v1_call");
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(out?.text || "{}") as Record<string, unknown>;
      } catch {
        parsed = { raw: out?.text || "" };
      }
      return jsonResponse({ ok: !out?.isError, tool, remaining: quota.remaining, ...parsed }, out?.isError ? 502 : 200);
    }

    if (url.pathname === "/api/export.csv") {
      if (request.method !== "POST") {
        return jsonResponse({ ok: false, error: "Method not allowed" }, 405, { Allow: "POST, OPTIONS" });
      }
      let body: { tool?: string; arguments?: Record<string, unknown> };
      try {
        body = (await request.json()) as { tool?: string; arguments?: Record<string, unknown> };
      } catch {
        return jsonResponse({ ok: false, error: "Invalid JSON payload" }, 400);
      }
      const tool = typeof body.tool === "string" ? body.tool : "";
      if (!TOOL_DEFINITIONS.some((t) => t.name === tool)) {
        return jsonResponse({ ok: false, error: `Unknown tool: ${tool}` }, 400);
      }
      const auth = await authorizeProExport(request, env);
      if (!auth.ok) {
        await recordFunnelEvent(env, "csv_export_upsell");
        return jsonResponse(
          {
            ok: false,
            locked: true,
            message: auth.error,
            checkoutPlan: "pack",
            pricingUrl: auth.pricingUrl,
          },
          auth.status,
        );
      }
      const args = body.arguments && typeof body.arguments === "object" ? { ...body.arguments, limit: 50 } : { limit: 50 };
      const out = await dispatchToolCall(tool, args, env, auth.tier);
      if (!out || out.isError) {
        return jsonResponse({ ok: false, error: out?.text || "Upstream export failed" }, 502);
      }
      let rows: Record<string, unknown>[] = [];
      try {
        const parsed = JSON.parse(out.text) as { results?: unknown };
        if (Array.isArray(parsed.results)) {
          rows = parsed.results as Record<string, unknown>[];
        } else if (parsed.results && typeof parsed.results === "object") {
          const obj = parsed.results as { product?: Record<string, unknown>; similar?: Record<string, unknown>[] };
          if (obj.product) {
            rows = [{ role: "target", ...obj.product }];
            if (Array.isArray(obj.similar)) {
              for (const s of obj.similar) rows.push({ role: "competitor", ...s });
            }
          } else {
            rows = [parsed.results as Record<string, unknown>];
          }
        }
      } catch {
        return jsonResponse({ ok: false, error: "Failed to serialize export rows" }, 500);
      }
      await recordFunnelEvent(env, "csv_export_pro");
      const csv = toCsv(rows);
      return new Response(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="marketscope-${tool}.csv"`,
          ...CORS_HEADERS,
        },
      });
    }

    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nAllow: /\nSitemap: https://marketscope.windseed.app/sitemap.xml\n", {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }

    if (url.pathname === "/llms.txt") {
      return new Response(renderLlmsTxt(), {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }

    if (url.pathname === `/${INDEXNOW_KEY}.txt`) {
      return new Response(INDEXNOW_KEY, {
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
      });
    }

    if (url.pathname === "/sitemap.xml") {
      const urls = ["/", "/account", "/privacy", "/terms"]
        .map((p) => `<url><loc>https://marketscope.windseed.app${p}</loc></url>`)
        .join("");
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } },
      );
    }

    if (url.pathname.startsWith("/api/account/")) {
      // 在转发到主站结账前记录真实点击计划，绝不阻塞或修改结账请求体
      if (url.pathname === "/api/account/guest-checkout" && request.method === "POST") {
        try {
          const payload = (await request.clone().json()) as { planSlug?: string };
          if (payload.planSlug === "pack") await recordFunnelEvent(env, "checkout_click_pack");
          else if (payload.planSlug === "pro") await recordFunnelEvent(env, "checkout_click_pro");
        } catch {
          // 忽略异常请求体解析
        }
      }
      return proxyToWindseedAuth(env, request, url.pathname);
    }

    if (url.pathname === "/api/keys") {
      const account = await fetchSignedInAccount(env, request);
      if (request.method === "GET") {
        if (!account) {
          return jsonResponse({ ok: true, signedIn: false, active: false, keys: [] });
        }
        const keys = await listAccountKeys(env, account.id);
        return jsonResponse({
          ok: true,
          signedIn: true,
          email: account.email,
          planSlug: account.planSlug,
          active: account.active,
          keys,
        });
      }
      if (request.method === "POST") {
        if (!account) {
          return jsonResponse({ ok: false, error: "Sign in required." }, 401);
        }
        if (!account.active) {
          return jsonResponse({ ok: false, error: "Active Pro Monthly or Credit Pack required." }, 403);
        }
        if (!env.DB) {
          return jsonResponse({ ok: false, error: "Database unavailable." }, 503);
        }
        const body = (await request.json().catch(() => ({}))) as { rotate?: boolean };
        const existing = await listAccountKeys(env, account.id);
        if (body.rotate) {
          await env.DB.prepare(`UPDATE api_keys SET status = 'revoked' WHERE account_id = ? AND status = 'active'`)
            .bind(account.id)
            .run();
        } else if (existing.length >= 2) {
          return jsonResponse(
            { ok: false, error: "Maximum 2 active keys reached. Rotate an existing key instead." },
            400,
          );
        }
        const generated = await generateApiKey();
        const planSlug = account.planSlug === "pro" ? "pro" : "pack";
        const quota = planSlug === "pack" ? PACK_QUOTA_CALLS : 0;
        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO api_keys (id, account_id, email, plan_slug, key_prefix, key_hash, status, total_calls, pack_quota, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)`,
        )
          .bind(crypto.randomUUID(), account.id, account.email, planSlug, generated.prefix, generated.hash, quota, now)
          .run();
        logAeEvent(env, "api_key_created", planSlug, "succeeded");
        return jsonResponse({ ok: true, productId: PRODUCT_ID, planSlug, apiKey: generated.plain, prefix: generated.prefix });
      }
      return jsonResponse({ ok: false, error: "Method not allowed" }, 405);
    }

    if (url.pathname === "/api/demo") {
      if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
      let body: { tool?: string; arguments?: Record<string, unknown> };
      try {
        body = (await request.json()) as { tool?: string; arguments?: Record<string, unknown> };
      } catch {
        return jsonResponse({ error: "Invalid JSON payload" }, 400);
      }
      const tool = typeof body.tool === "string" ? body.tool : "";
      if (!TOOL_DEFINITIONS.some((t) => t.name === tool)) {
        return jsonResponse({ error: `Unknown tool: ${tool}` }, 400);
      }
      const quota = await authorizeAndConsumeCall(request, env);
      if (!quota.allowed) {
        return jsonResponse({ isError: false, text: quota.reason });
      }
      const out = await dispatchToolCall(tool, body.arguments ?? {}, env, quota.tier);
      logAeEvent(env, "playground_call", tool, out?.isError ? "failed" : "succeeded");
      await recordFunnelEvent(env, "playground_run");
      return jsonResponse(out ?? { error: "Tool not found", isError: true });
    }

    if (url.pathname === "/mcp") {
      if (request.method === "GET") {
        return jsonResponse(
          {
            error: "Streamable HTTP MCP endpoint accepts POST JSON-RPC 2.0 requests.",
            endpoint: "https://marketscope.windseed.app/mcp",
          },
          405,
          { Allow: "POST, OPTIONS" },
        );
      }
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "POST, OPTIONS" });
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return rpcError(null, -32700, "Invalid JSON payload", 400);
      }
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return rpcError(null, -32600, "Expected single JSON-RPC request object", 400);
      }
      return handleMcpRpc(body as JsonRpcRequest, request, env);
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      await recordFunnelEvent(env, "landing_view", request);
      return new Response(renderLandingHtml(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" },
      });
    }
    if (url.pathname === "/account") {
      return new Response(renderAccountHtml(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
    if (url.pathname === "/privacy") {
      return new Response(renderPrivacyHtml(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (url.pathname === "/terms") {
      return new Response(renderTermsHtml(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
