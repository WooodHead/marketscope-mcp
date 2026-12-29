// 上游 5 套商业数据服务客户端（数字商品、SaaS 定价、App Store、Google Play、Chrome 插件）
// 严格执行免费/付费字段边界与 Google Play searchMode=contains、排除非公开或非国际数据源。

export interface UpstreamEnv {
  DIGITAL_READ_API_TOKEN?: string;
  PRICING_READ_API_TOKEN?: string;
}

export type TierKind = "free" | "pack" | "pro";

export interface ToolResultPayload {
  text: string;
  isError?: boolean;
}

const DIGITAL_BASE = "https://digital.windtask.com";
const PRICING_BASE = "https://pricing.windseed.app";
const APPS_BASE = "https://apps.windseed.app";
const PLAY_BASE = "https://play.windseed.app";
const CRX_BASE = "https://crx.windseed.app";

const BLOCKED_PLATFORMS = ["afdian", "juejin", "sspai", "imooc", "hahow", "apify"];
const BLOCKED_SET = new Set(BLOCKED_PLATFORMS);

const UPGRADE_URL = "https://marketscope.windseed.app/#pricing";
const APIFY_URL = "https://apify.com/windseed";

const FREE_UPGRADE_NOTE = `Free tier returns up to 5 rows with core fields only (10 calls/day). Unlock 50 rows/call, revenue estimates, pricing evidence, tech stack, and review pain-point extraction with a Pro API key ($19 for 500 calls or $19/mo for 2,000 calls): ${UPGRADE_URL}. Need 10,000+ row bulk exports? Use our Apify Store actors: ${APIFY_URL}`;

function clampLimit(raw: unknown, isPro: boolean): number {
  const maxAllowed = isPro ? 50 : 5;
  const fallback = isPro ? 20 : 5;
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(maxAllowed, Math.round(num)));
}

function cleanStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return [...new Set(val.map((v) => String(v ?? "").trim()).filter(Boolean))];
}

function normalizeDomain(raw: unknown): string | null {
  let text = String(raw ?? "").trim().toLowerCase();
  if (!text) return null;
  text = text
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#]/)[0]
    .replace(/:\d+$/, "");
  if (!text || !text.includes(".") || !/^[a-z0-9.-]+$/.test(text)) return null;
  return text;
}

function extractExtensionId(raw: unknown): string | null {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return null;
  const match = text.match(/(?:^|\/)([a-p]{32})(?:[/?#]|$)/);
  if (match) return match[1];
  const bare = text.match(/\b([a-p]{32})\b/);
  return bare ? bare[1] : null;
}

function isBlockedPlatform(platform: unknown, region?: unknown): boolean {
  if (String(region ?? "").trim().toLowerCase() === "cn") return true;
  const slug = String(platform ?? "").trim().toLowerCase();
  return Boolean(slug) && BLOCKED_SET.has(slug);
}

function isBlockedId(id: unknown): boolean {
  const text = String(id ?? "").trim().toLowerCase();
  if (!text.includes(":")) return false;
  return BLOCKED_SET.has(text.split(":", 1)[0]);
}

async function fetchJson(
  url: string,
  opts: { headers?: Record<string, string>; allowNotFound?: boolean; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<Record<string, unknown> | null> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? 25000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "MarketScope-MCP/1.0 (+https://marketscope.windseed.app)",
        ...(opts.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (opts.allowNotFound && res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Upstream API returned HTTP ${res.status}`);
    }
    return (await res.json()) as Record<string, unknown>;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Upstream API request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function formatPayload(data: unknown, isPro: boolean, count: number): ToolResultPayload {
  const payload: Record<string, unknown> = {
    tier: isPro ? "pro" : "free",
    count,
    results: data,
  };
  if (!isPro) {
    payload.upgradeNote = FREE_UPGRADE_NOTE;
  }
  return { text: JSON.stringify(payload, null, 2) };
}

function errorPayload(message: string): ToolResultPayload {
  return { text: JSON.stringify({ error: message }), isError: true };
}

export async function searchDigitalProducts(
  args: Record<string, unknown>,
  env: UpstreamEnv,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const token = (env.DIGITAL_READ_API_TOKEN ?? "").trim();
  if (!token) return errorPayload("Digital products upstream token is not configured.");

  const isPro = tier !== "free";
  const limit = clampLimit(args.limit, isPro);
  const sp = new URLSearchParams();
  sp.set("region", "global");
  sp.set("excludePlatform", BLOCKED_PLATFORMS.join(","));
  sp.set("excludePhysical", "true");
  sp.set("includeTotal", "false");
  sp.set("includeDescription", isPro ? "true" : "false");
  sp.set("limit", String(limit));

  if (typeof args.query === "string" && args.query.trim()) {
    sp.set("q", args.query.trim());
  }
  const platforms = cleanStringArray(args.platforms)
    .map((p) => p.toLowerCase())
    .filter((p) => !BLOCKED_SET.has(p));
  if (Array.isArray(args.platforms) && args.platforms.length > 0 && platforms.length === 0) {
    return formatPayload([], isPro, 0);
  }
  if (platforms.length > 0) {
    sp.set("platform", platforms.join(","));
  }
  const paidFilter = String(args.paidFilter ?? "all");
  if (paidFilter === "paid" || paidFilter === "free") {
    sp.set("paid", paidFilter);
  }
  if (args.minPriceUsd !== undefined && Number.isFinite(Number(args.minPriceUsd))) {
    sp.set("minPrice", String(Number(args.minPriceUsd)));
  }
  const validSorts = new Set(["commercial_desc", "revenue_desc", "sales_desc", "rating_desc", "newest"]);
  const sort = typeof args.sort === "string" && validSorts.has(args.sort) ? args.sort : "commercial_desc";
  sp.set("sort", sort);

  try {
    const resp = await fetchJson(`${DIGITAL_BASE}/api/products?${sp.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      fetchImpl,
    });
    const rows = Array.isArray(resp?.data) ? (resp.data as Record<string, unknown>[]) : [];
    const cleaned = rows
      .filter((r) => !isBlockedPlatform(r.platform, r.region) && !isBlockedId(r.id))
      .slice(0, limit)
      .map((r) => {
        const base: Record<string, unknown> = {
          id: r.id ?? null,
          platform: r.platform ?? null,
          title: r.title ?? null,
          url: r.url ?? null,
          creatorName: r.creatorName ?? null,
          productFormat: r.productFormat ?? null,
          priceUsd: r.priceUsd ?? null,
          recurrence: r.recurrence ?? null,
          isPaid: Boolean(r.isPaid),
          ratingAvg: r.ratingAvg ?? null,
          ratingCount: r.ratingCount ?? null,
          salesCount: r.salesCount ?? null,
        };
        if (isPro) {
          base.estRevenueUsd = r.estRevenueUsd ?? null;
          base.revenueBasis = r.revenueBasis ?? null;
          base.commercialScore = r.commercialScore ?? null;
          base.needGroup = r.needGroup ?? null;
          base.needTags = Array.isArray(r.needTags) ? r.needTags : [];
          base.description = typeof r.description === "string" ? r.description.slice(0, 500) : null;
        } else {
          // 免费版仅提示真实存在的付费字段，绝不返回具体付费数值
          if (r.estRevenueUsd !== null && r.estRevenueUsd !== undefined) base.estRevenueUsd = "[Pro]";
          if (r.commercialScore !== null && r.commercialScore !== undefined) base.commercialScore = "[Pro]";
          if (Array.isArray(r.needTags) && r.needTags.length > 0) base.needTagsCount = r.needTags.length;
        }
        return base;
      });
    return formatPayload(cleaned, isPro, cleaned.length);
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to query digital products.");
  }
}

export async function getTrendingDigitalProducts(
  args: Record<string, unknown>,
  env: UpstreamEnv,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const token = (env.DIGITAL_READ_API_TOKEN ?? "").trim();
  if (!token) return errorPayload("Digital products upstream token is not configured.");

  const isPro = tier !== "free";
  const limit = clampLimit(args.limit, isPro);
  const mode = args.mode === "niches" ? "niches" : "movers";
  const platforms = cleanStringArray(args.platforms)
    .map((p) => p.toLowerCase())
    .filter((p) => !BLOCKED_SET.has(p));
  if (Array.isArray(args.platforms) && args.platforms.length > 0 && platforms.length === 0) {
    return formatPayload([], isPro, 0);
  }

  try {
    if (mode === "niches") {
      const sp = new URLSearchParams();
      sp.set("section", "niches");
      sp.set("region", "global");
      sp.set("excludePlatform", BLOCKED_PLATFORMS.join(","));
      sp.set("excludePhysical", "true");
      sp.set("sort", "opportunity");
      sp.set("includeSamples", isPro ? "true" : "false");
      sp.set("limit", String(limit));
      if (typeof args.query === "string" && args.query.trim()) {
        sp.set("search", args.query.trim());
      }
      if (platforms.length > 0) sp.set("platform", platforms.join(","));
      const resp = await fetchJson(`${DIGITAL_BASE}/api/opportunities?${sp.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        fetchImpl,
      });
      const niches = Array.isArray(resp?.niches) ? (resp.niches as Record<string, unknown>[]) : [];
      const cleaned = niches.slice(0, limit).map((n) => {
        const filteredPlatforms: Record<string, unknown> = {};
        if (n.platforms && typeof n.platforms === "object") {
          for (const [p, cnt] of Object.entries(n.platforms as Record<string, unknown>)) {
            if (!isBlockedPlatform(p)) filteredPlatforms[p] = cnt;
          }
        }
        const base: Record<string, unknown> = {
          recordType: "niche_opportunity",
          ngram: n.ngram ?? null,
          productCount: n.productCount ?? null,
          paidRatio: n.paidRatio ?? null,
          medianPriceUsd: n.medianPriceUsd ?? null,
          momentum: n.momentum ?? null,
          platforms: filteredPlatforms,
        };
        if (isPro) {
          base.opportunityScore = n.opportunityScore ?? null;
          base.avgCommercialScore = n.avgCommercialScore ?? null;
          base.count7d = n.count7d ?? null;
          base.count30d = n.count30d ?? null;
          base.samples = Array.isArray(n.samples)
            ? (n.samples as Record<string, unknown>[])
                .filter((s) => !isBlockedPlatform(s.platform) && !isBlockedId(s.id))
                .slice(0, 5)
            : [];
        } else if (n.opportunityScore !== null && n.opportunityScore !== undefined) {
          base.opportunityScore = "[Pro]";
        }
        return base;
      });
      return formatPayload(cleaned, isPro, cleaned.length);
    }

    const daysNum = Number(args.days);
    const days = Number.isFinite(daysNum) ? Math.max(1, Math.min(90, Math.round(daysNum))) : 14;
    const sp = new URLSearchParams();
    sp.set("type", "movers");
    sp.set("days", String(days));
    sp.set("sort", "momentum");
    sp.set("region", "global");
    sp.set("excludePlatform", BLOCKED_PLATFORMS.join(","));
    sp.set("limit", String(limit));
    if (platforms.length > 0) sp.set("platform", platforms.join(","));

    const resp = await fetchJson(`${DIGITAL_BASE}/api/trending?${sp.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      fetchImpl,
    });
    const movers = Array.isArray(resp?.movers) ? (resp.movers as Record<string, unknown>[]) : [];
    const cleaned = movers
      .filter((m) => !isBlockedPlatform(m.platform, m.region) && !isBlockedId(m.id))
      .slice(0, limit)
      .map((m) => {
        const base: Record<string, unknown> = {
          recordType: "trending_mover",
          id: m.id ?? null,
          platform: m.platform ?? null,
          title: m.title ?? null,
          creatorName: m.creatorName ?? null,
          productFormat: m.productFormat ?? null,
          priceUsd: m.priceUsd ?? null,
          recurrence: m.recurrence ?? null,
          deltaSales: m.deltaSales ?? 0,
          deltaRatings: m.deltaRatings ?? 0,
        };
        if (isPro) {
          base.deltaRevenueUsd = m.deltaRevenueUsd ?? null;
          base.deltaRevenueBasis = m.deltaRevenueBasis ?? null;
          base.dailyRevenueVelocityUsd = m.dailyRevenueVelocityUsd ?? null;
          base.commercialScore = m.commercialScore ?? null;
          base.spanHours = m.spanHours ?? null;
        } else if (m.deltaRevenueUsd !== null && m.deltaRevenueUsd !== undefined) {
          base.deltaRevenueUsd = "[Pro]";
        }
        return base;
      });
    return formatPayload(cleaned, isPro, cleaned.length);
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to query trending digital products.");
  }
}

export async function searchSaasPricing(
  args: Record<string, unknown>,
  env: UpstreamEnv,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const token = (env.PRICING_READ_API_TOKEN ?? "").trim();
  if (!token) return errorPayload("SaaS pricing upstream token is not configured.");

  const isPro = tier !== "free";
  const limit = clampLimit(args.limit, isPro);
  const validScopes = new Set(["software", "new", "all"]);
  const validSorts = new Set(["traffic_desc", "price_asc", "price_desc", "first"]);
  const sp = new URLSearchParams();
  sp.set("scope", typeof args.scope === "string" && validScopes.has(args.scope) ? args.scope : "software");
  sp.set("sort", typeof args.sort === "string" && validSorts.has(args.sort) ? args.sort : "traffic_desc");
  sp.set("detail", isPro ? "full" : "summary");
  sp.set("limit", String(limit));
  sp.set("offset", "0");

  if (typeof args.query === "string" && args.query.trim()) sp.set("q", args.query.trim());
  if (typeof args.payment === "string" && args.payment.trim()) sp.set("payment", args.payment.trim());
  if (args.maxPrice !== undefined && Number.isFinite(Number(args.maxPrice))) {
    sp.set("maxPrice", String(Number(args.maxPrice)));
  }
  if (typeof args.hasFreeTier === "boolean") {
    sp.set("hasFree", String(args.hasFreeTier));
  }

  try {
    const resp = await fetchJson(`${PRICING_BASE}/api/products?${sp.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      fetchImpl,
    });
    const rows = Array.isArray(resp?.data)
      ? (resp.data as Record<string, unknown>[])
      : Array.isArray(resp?.items)
        ? (resp.items as Record<string, unknown>[])
        : [];
    const cleaned = rows.slice(0, limit).map((raw) => {
      const price = (raw.price ?? {}) as Record<string, unknown>;
      const startObj = (price.start ?? {}) as Record<string, unknown>;
      const freeObj = (price.free ?? {}) as Record<string, unknown>;
      const periodObj = (price.period ?? {}) as Record<string, unknown>;
      const traffic = (raw.traffic ?? {}) as Record<string, unknown>;
      const base: Record<string, unknown> = {
        domain: raw.domain ?? null,
        name: raw.name ?? null,
        url: raw.url ?? null,
        startPriceLabel: startObj.v ?? null,
        billingPeriod: periodObj.v ?? null,
        hasFreeTier: Boolean(freeObj.v),
        bestRank: traffic.bestRank ?? null,
      };
      if (isPro) {
        const mkt = (raw.marketing ?? {}) as Record<string, unknown>;
        const bl = (raw.backlinks ?? {}) as Record<string, unknown>;
        base.description = raw.desc ?? null;
        base.paymentProviders = Array.isArray(raw.paymentProviders)
          ? (raw.paymentProviders as Record<string, unknown>[]).map((p) => p.id ?? p.name).filter(Boolean)
          : [];
        base.marketingStrategies = Array.isArray(mkt.strategies)
          ? (mkt.strategies as Record<string, unknown>[]).map((s) => s.key).filter(Boolean)
          : [];
        base.adPixels = Array.isArray(mkt.adPixels)
          ? (mkt.adPixels as Record<string, unknown>[]).map((x) => x.id ?? x.label).filter(Boolean)
          : [];
        base.monthlyVisits = traffic.monthlyVisits ?? null;
        base.oprScore = traffic.oprScore ?? null;
        base.refDomains = traffic.refDomains ?? null;
        base.backlinksTotal = bl.totalLinks ?? 0;
        base.pricingPages = Array.isArray(raw.pricingPages)
          ? (raw.pricingPages as Record<string, unknown>[]).slice(0, 3).map((pp) => ({
              url: pp.url ?? null,
              checkedAt: pp.checkedAt ?? null,
            }))
          : [];
      } else {
        if (Array.isArray(raw.paymentProviders) && raw.paymentProviders.length > 0) base.paymentProviders = "[Pro]";
        if (traffic.monthlyVisits !== null && traffic.monthlyVisits !== undefined) base.monthlyVisits = "[Pro]";
        if (Array.isArray(raw.pricingPages) && raw.pricingPages.length > 0) base.pricingPagesDetected = raw.pricingPages.length;
      }
      return base;
    });
    return formatPayload(cleaned, isPro, cleaned.length);
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to query SaaS pricing.");
  }
}

export async function getSaasCompetitors(
  args: Record<string, unknown>,
  env: UpstreamEnv,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const token = (env.PRICING_READ_API_TOKEN ?? "").trim();
  if (!token) return errorPayload("SaaS pricing upstream token is not configured.");

  const domain = normalizeDomain(args.domain);
  if (!domain) return errorPayload("Please provide a valid domain name (e.g. ahrefs.com).");

  const isPro = tier !== "free";
  try {
    const resp = await fetchJson(`${PRICING_BASE}/api/products/${encodeURIComponent(domain)}?withSimilar=1`, {
      headers: { Authorization: `Bearer ${token}` },
      allowNotFound: true,
      fetchImpl,
    });
    if (!resp || !resp.product) {
      return formatPayload({ domain, found: false, similar: [] }, isPro, 0);
    }
    const raw = resp.product as Record<string, unknown>;
    const price = (raw.price ?? {}) as Record<string, unknown>;
    const startObj = (price.start ?? {}) as Record<string, unknown>;
    const traffic = (raw.traffic ?? {}) as Record<string, unknown>;
    const target: Record<string, unknown> = {
      domain: raw.domain ?? domain,
      name: raw.name ?? null,
      url: raw.url ?? null,
      startPriceLabel: startObj.v ?? null,
      hasFreeTier: Boolean(((price.free ?? {}) as Record<string, unknown>).v),
      bestRank: traffic.bestRank ?? null,
    };
    if (isPro) {
      const mkt = (raw.marketing ?? {}) as Record<string, unknown>;
      target.description = raw.desc ?? null;
      target.monthlyVisits = traffic.monthlyVisits ?? null;
      target.oprScore = traffic.oprScore ?? null;
      target.paymentProviders = Array.isArray(raw.paymentProviders)
        ? (raw.paymentProviders as Record<string, unknown>[]).map((p) => p.id ?? p.name).filter(Boolean)
        : [];
      target.marketingStrategies = Array.isArray(mkt.strategies)
        ? (mkt.strategies as Record<string, unknown>[]).map((s) => s.key).filter(Boolean)
        : [];
      target.adPixels = Array.isArray(mkt.adPixels)
        ? (mkt.adPixels as Record<string, unknown>[]).map((x) => x.id ?? x.label).filter(Boolean)
        : [];
      target.trafficHistory = Array.isArray(traffic.history) ? traffic.history.slice(0, 12) : [];
      target.pricingPages = Array.isArray(raw.pricingPages)
        ? (raw.pricingPages as Record<string, unknown>[]).slice(0, 4).map((pp) => ({
            url: pp.url ?? null,
            checkedAt: pp.checkedAt ?? null,
            evidence: Array.isArray(pp.evidence)
              ? (pp.evidence as Record<string, unknown>[]).slice(0, 8).map((ev) => ({
                  text: ev.text ?? null,
                  amount: ev.amount ?? null,
                  currency: ev.currency ?? null,
                }))
              : [],
          }))
        : [];
    } else {
      target.pricingEvidenceLocked = true;
    }
    const rawSimilar = Array.isArray(resp.similar) ? (resp.similar as Record<string, unknown>[]) : [];
    const similarLimit = isPro ? 20 : 3;
    const similar = rawSimilar.slice(0, similarLimit).map((s) => {
      const spObj = (s.price ?? {}) as Record<string, unknown>;
      const stObj = (spObj.start ?? {}) as Record<string, unknown>;
      const stTraffic = (s.traffic ?? {}) as Record<string, unknown>;
      const item: Record<string, unknown> = {
        domain: s.domain ?? null,
        name: s.name ?? null,
        startPriceLabel: stObj.v ?? null,
        bestRank: stTraffic.bestRank ?? null,
      };
      if (isPro) {
        item.paymentProviders = Array.isArray(s.paymentProviders)
          ? (s.paymentProviders as Record<string, unknown>[]).map((p) => p.id ?? p.name).filter(Boolean)
          : [];
        item.monthlyVisits = stTraffic.monthlyVisits ?? null;
      }
      return item;
    });
    return formatPayload(
      isPro
        ? { found: true, product: target, similar }
        : { found: true, product: target, totalSimilarAvailable: rawSimilar.length, similar },
      isPro,
      1 + similar.length,
    );
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to look up SaaS competitors.");
  }
}

export async function searchAppStoreAndPlay(
  args: Record<string, unknown>,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const isPro = tier !== "free";
  const limit = clampLimit(args.limit, isPro);
  const store = args.store === "google_play" ? "google_play" : "apple";
  const sfRaw = String(args.storefront ?? "us").trim().toLowerCase();
  const storefront = /^[a-z]{2}$/.test(sfRaw) ? sfRaw : "us";

  try {
    if (store === "apple" && typeof args.appIdForReviews === "string" && args.appIdForReviews.trim()) {
      if (!isPro) {
        return formatPayload(
          {
            locked: true,
            message: "App Store review pain-point extraction requires a Pro API key.",
            pricingUrl: UPGRADE_URL,
          },
          false,
          0,
        );
      }
      const idMatch = args.appIdForReviews.trim().match(/(\d+)/);
      if (!idMatch) return errorPayload("Please provide a numeric Apple appStoreId for appIdForReviews.");
      const sp = new URLSearchParams({
        storefront,
        limit: String(limit),
        offset: "0",
        rating: "1",
      });
      const resp = await fetchJson(`${APPS_BASE}/api/v1/reviews/${encodeURIComponent(idMatch[1])}?${sp.toString()}`, {
        allowNotFound: true,
        fetchImpl,
      });
      const rows = Array.isArray(resp?.reviews) ? (resp.reviews as Record<string, unknown>[]) : [];
      const cleaned = rows.slice(0, limit).map((r) => ({
        recordType: "apple_review",
        rating: r.rating ?? null,
        title: r.title ?? null,
        content: r.content ?? null,
        appVersion: r.app_version ?? null,
        reviewedAt: r.reviewed_at ?? null,
      }));
      return formatPayload(cleaned, true, cleaned.length);
    }

    if (store === "google_play") {
      const sp = new URLSearchParams();
      if (typeof args.query === "string" && args.query.trim()) {
        sp.set("query", args.query.trim());
        // Google Play 后端无 FTS 索引表，必须强制使用 contains 查询
        sp.set("searchMode", "contains");
      }
      if (typeof args.isPaid === "boolean") sp.set("isPaid", String(args.isPaid));
      if (typeof args.hasIap === "boolean") sp.set("hasIap", String(args.hasIap));
      const validSorts = new Set(["users_desc", "rating_count_desc", "rating_desc", "updated_desc"]);
      const sort = typeof args.sort === "string" && validSorts.has(args.sort) ? args.sort : "rating_count_desc";
      sp.set("sort", sort);
      sp.set("limit", String(limit));
      sp.set("includeTotal", "false");

      const resp = await fetchJson(`${PLAY_BASE}/api/v1/apps?${sp.toString()}`, { fetchImpl });
      const rows = Array.isArray(resp?.data) ? (resp.data as Record<string, unknown>[]) : [];
      const cleaned = rows.slice(0, limit).map((r) => {
        const pkg = String(r.appId ?? "");
        const base: Record<string, unknown> = {
          store: "google_play",
          packageId: pkg || null,
          name: r.name ?? null,
          storeUrl: pkg ? `https://play.google.com/store/apps/details?id=${encodeURIComponent(pkg)}` : null,
          ratingValue: r.ratingValue ?? null,
          ratingCount: r.ratingCount ?? null,
          isPaid: Boolean(r.isPaid),
          hasInAppPurchases: Boolean(r.hasInAppPurchases),
        };
        if (isPro) {
          base.installsMin = r.usersCount ?? null;
          base.priceAmount = r.priceAmount ?? null;
          base.currency = r.currency ?? null;
          base.iapRange = r.iapRange ?? null;
          base.developerName = r.developerName ?? null;
          base.category = r.category ?? null;
          base.shortDescription = r.shortDescription ?? null;
        } else {
          if (r.iapRange) base.iapRange = "[Pro]";
          if (r.usersCount !== null && r.usersCount !== undefined) base.installsMin = "[Pro]";
        }
        return base;
      });
      return formatPayload(cleaned, isPro, cleaned.length);
    }

    const sp = new URLSearchParams();
    sp.set("storefront", storefront);
    if (typeof args.query === "string" && args.query.trim()) {
      sp.set("query", args.query.trim());
    }
    if (typeof args.isPaid === "boolean") sp.set("isPaid", String(args.isPaid));
    if (typeof args.hasIap === "boolean") sp.set("hasIap", String(args.hasIap));
    const validSorts = new Set(["rating_count_desc", "rating_desc", "updated_desc"]);
    const sort = typeof args.sort === "string" && validSorts.has(args.sort) ? args.sort : "rating_count_desc";
    sp.set("sort", sort);
    sp.set("limit", String(limit));
    sp.set("includeTotal", "false");

    const resp = await fetchJson(`${APPS_BASE}/api/v1/apps?${sp.toString()}`, { fetchImpl });
    const rows = Array.isArray(resp?.data) ? (resp.data as Record<string, unknown>[]) : [];
    const cleaned = rows.slice(0, limit).map((r) => {
      const appId = String(r.appId ?? "");
      const [sf, numericId] = appId.includes(":") ? appId.split(":", 2) : [storefront, appId];
      const base: Record<string, unknown> = {
        store: "apple",
        appId: appId || null,
        name: r.name ?? null,
        storeUrl: numericId ? `https://apps.apple.com/${sf}/app/id${numericId}` : null,
        ratingValue: r.ratingValue ?? null,
        ratingCount: r.ratingCount ?? null,
        isPaid: Boolean(r.isPaid),
        hasInAppPurchases: Boolean(r.hasInAppPurchases),
      };
      if (isPro) {
        base.category = r.category ?? null;
        base.shortDescription = r.shortDescription ?? null;
        base.tags = Array.isArray(r.tags) ? r.tags : [];
        base.appUpdatedAt = r.appUpdatedAt ?? null;
      }
      return base;
    });
    return formatPayload(cleaned, isPro, cleaned.length);
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to query app store data.");
  }
}

export async function searchChromeExtensions(
  args: Record<string, unknown>,
  tier: TierKind,
  fetchImpl: typeof fetch = fetch,
): Promise<ToolResultPayload> {
  const isPro = tier !== "free";
  const limit = clampLimit(args.limit, isPro);

  try {
    if (typeof args.extensionIdForReviews === "string" && args.extensionIdForReviews.trim()) {
      if (!isPro) {
        return formatPayload(
          {
            locked: true,
            message: "Chrome extension review extraction requires a Pro API key.",
            pricingUrl: UPGRADE_URL,
          },
          false,
          0,
        );
      }
      const extId = extractExtensionId(args.extensionIdForReviews);
      if (!extId) return errorPayload("Please provide a valid 32-character Chrome extension ID or store URL.");
      const sp = new URLSearchParams({ page: "1", limit: String(limit), sort: "helpful", rating: "1" });
      const resp = await fetchJson(`${CRX_BASE}/api/v1/extensions/${encodeURIComponent(extId)}/reviews?${sp.toString()}`, {
        allowNotFound: true,
        fetchImpl,
      });
      const rows = Array.isArray(resp?.data) ? (resp.data as Record<string, unknown>[]) : [];
      const cleaned = rows.slice(0, limit).map((r) => ({
        recordType: "chrome_review",
        rating: r.rating ?? null,
        reviewText: r.reviewText ?? null,
        thumbsUp: r.thumbsUp ?? 0,
        extensionVersion: r.extensionVersion ?? null,
        reviewCreatedAt: r.reviewCreatedAt ?? null,
      }));
      return formatPayload(cleaned, true, cleaned.length);
    }

    const sp = new URLSearchParams();
    if (typeof args.query === "string" && args.query.trim()) sp.set("query", args.query.trim());
    if (typeof args.isPaid === "boolean") sp.set("isPaid", String(args.isPaid));
    const rules: Record<string, unknown>[] = [{ field: "extensionType", op: "eq", value: 1 }];
    if (args.minUsers !== undefined && Number.isFinite(Number(args.minUsers))) {
      rules.push({ field: "usersCount", op: "gte", value: Number(args.minUsers) });
    }
    sp.set("where", JSON.stringify(rules));
    const validSorts = new Set(["users_desc", "rating_desc", "rating_count_desc", "updated_desc"]);
    const sort = typeof args.sort === "string" && validSorts.has(args.sort) ? args.sort : "users_desc";
    sp.set("sort", sort);
    sp.set("limit", String(limit));
    sp.set("includeTotal", "false");

    const resp = await fetchJson(`${CRX_BASE}/api/v1/extensions?${sp.toString()}`, { fetchImpl });
    const rows = Array.isArray(resp?.data) ? (resp.data as Record<string, unknown>[]) : [];
    const cleaned = rows.slice(0, limit).map((r) => {
      const extId = String(r.extensionId ?? "");
      const base: Record<string, unknown> = {
        extensionId: extId || null,
        name: r.name ?? null,
        storeUrl: r.storeUrl || (extId ? `https://chromewebstore.google.com/detail/${extId}` : null),
        usersCount: r.usersCount ?? null,
        ratingValue: r.ratingValue ?? null,
        ratingCount: r.ratingCount ?? null,
        isPaid: Boolean(r.isPaid),
      };
      if (isPro) {
        base.shortDescription = r.shortDescription ?? null;
        base.category = r.category ?? null;
        base.developerName = r.developerName ?? null;
        base.hasInAppPurchases = Boolean(r.hasInAppPurchases);
        base.growth7dPercent = r.growth7dPercent ?? null;
        base.growth7dUsersDelta = r.growth7dUsersDelta ?? null;
        base.opportunitySignal = r.opportunitySignal ?? null;
        base.extensionUpdatedAt = r.extensionUpdatedAt ?? null;
      } else if (r.growth7dPercent !== null && r.growth7dPercent !== undefined) {
        base.growth7dPercent = "[Pro]";
      }
      return base;
    });
    return formatPayload(cleaned, isPro, cleaned.length);
  } catch (err) {
    return errorPayload(err instanceof Error ? err.message : "Failed to query Chrome extensions.");
  }
}
