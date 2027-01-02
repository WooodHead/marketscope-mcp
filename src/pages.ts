/* Hallmark · genre: modern-minimal · macrostructure: Component Playground · theme: Cobalt · nav: N1b · footer: Ft2 */
// MarketScope MCP 开发者着陆页、交互试查台、定价、账号 Key 管理与隐私条款页。
// 遵循无嵌套卡片、无左侧彩色竖条、无仿造终端红黄绿圆点与移动端 390px 零横向溢出要求。

const BASE_CSS = `
:root {
  --bg: #FAFBFD;
  --surface: #FFFFFF;
  --surface-muted: #F1F5F9;
  --ink: #0F172A;
  --ink-muted: #475569;
  --ink-subtle: #64748B;
  --accent: #1D4ED8;
  --accent-hover: #1E40AF;
  --accent-soft: #EFF6FF;
  --border: #E2E8F0;
  --border-strong: #CBD5E1;
  --success: #047857;
  --success-bg: #ECFDF5;
  --danger: #B91C1C;
  --danger-bg: #FEF2F2;
  --font-display: "Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --font-body: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 15px;
  line-height: 1.6;
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
code, pre { font-family: var(--font-mono); }

.wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 24px;
}

.topbar {
  border-bottom: 1px solid var(--border);
  background: rgba(250, 251, 253, 0.92);
  backdrop-filter: blur(8px);
  position: sticky;
  top: 0;
  z-index: 20;
}
.topbar-inner {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 16px;
  color: var(--ink);
  white-space: nowrap;
}
.brand:hover { text-decoration: none; }
.brand-mark {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  background: var(--accent);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
}
.nav {
  display: flex;
  align-items: center;
  gap: 20px;
}
.nav a {
  color: var(--ink-muted);
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}
.nav a:hover { color: var(--ink); text-decoration: none; }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  border-radius: 6px;
  font-family: var(--font-body);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid transparent;
  transition: background-color 140ms ease, border-color 140ms ease, transform 100ms ease;
}
.btn:active { transform: translateY(1px); }
.btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.btn-primary {
  background: var(--accent);
  color: #FFFFFF;
}
.btn-primary:hover { background: var(--accent-hover); text-decoration: none; }
.btn-secondary {
  background: var(--surface);
  color: var(--ink);
  border-color: var(--border-strong);
}
.btn-secondary:hover { background: var(--surface-muted); text-decoration: none; }
.btn-sm { height: 32px; padding: 0 12px; font-size: 13px; }
.btn:disabled { opacity: 0.6; cursor: not-allowed; }

.hero {
  padding: 64px 0 48px;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 48px;
  align-items: start;
}
.eyebrow {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  letter-spacing: 0.02em;
  margin-bottom: 14px;
}
h1, h2, h3 {
  font-family: var(--font-display);
  font-style: normal;
  color: var(--ink);
  margin: 0;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
  min-width: 0;
}
h1 {
  font-size: clamp(2rem, 3.6vw, 2.9rem);
  line-height: 1.12;
  font-weight: 700;
  margin-bottom: 16px;
}
h2 {
  font-size: clamp(1.45rem, 2.4vw, 1.9rem);
  line-height: 1.2;
  font-weight: 700;
  margin-bottom: 10px;
}
h3 {
  font-size: 17px;
  line-height: 1.3;
  font-weight: 600;
}
.lede {
  font-size: 16px;
  color: var(--ink-muted);
  margin: 0 0 24px;
  max-width: 54ch;
}
.endpoint-row {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 6px 6px 12px;
  margin-bottom: 18px;
  max-width: 500px;
}
.endpoint-row code {
  font-size: 13px;
  color: var(--ink);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 24px;
}
.stat-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px 20px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}
.stat-item strong {
  display: block;
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 700;
  color: var(--ink);
}
.stat-item span {
  font-size: 12px;
  color: var(--ink-subtle);
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
}
.tab-bar {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  padding: 8px 10px 0;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  overflow-x: auto;
}
.tab-btn {
  appearance: none;
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 8px 10px;
  font-family: var(--font-body);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink-subtle);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.tab-btn:hover { color: var(--ink); }
.tab-btn[aria-selected="true"] {
  color: var(--accent);
  border-bottom-color: var(--accent);
}
.snippet-body {
  padding: 16px;
}
.snippet-pre {
  margin: 0 0 12px;
  padding: 14px;
  background: var(--surface-muted);
  border-radius: 6px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--ink);
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.section {
  padding: 56px 0;
}
.section-head {
  margin-bottom: 28px;
}
.section-head p {
  color: var(--ink-muted);
  margin: 6px 0 0;
  max-width: 62ch;
}

.playground {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 24px;
}
.pg-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}
.preset-pill {
  appearance: none;
  background: var(--bg);
  color: var(--ink-muted);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.preset-pill:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}
.pg-controls {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1.3fr) auto;
  gap: 12px;
  align-items: end;
  margin-bottom: 18px;
}
.field label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-muted);
  margin-bottom: 6px;
}
.input, .select {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 14px;
}
.select {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 36px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M2.5 4.5L6 8L9.5 4.5' stroke='%23475569' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
}
.input:focus, .select:focus {
  outline: 2px solid var(--accent-soft);
  border-color: var(--accent);
}
.pg-output-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--ink-subtle);
  margin-bottom: 8px;
}
.pg-output {
  margin: 0;
  padding: 16px;
  background: var(--surface-muted);
  border-radius: 6px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--ink);
  min-height: 160px;
  max-height: 380px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.table-wrap {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}
th {
  padding: 12px 16px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ink-subtle);
  border-bottom: 1px solid var(--border);
  background: var(--bg);
}
td {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  vertical-align: top;
  color: var(--ink-muted);
}
tr:last-child td { border-bottom: 0; }
td code {
  font-size: 12.5px;
  color: var(--ink);
  background: var(--surface-muted);
  padding: 2px 6px;
  border-radius: 4px;
}

.pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  align-items: stretch;
}
.plan {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 24px;
  display: flex;
  flex-direction: column;
}
.plan-featured {
  border-color: var(--accent);
}
.plan-badge {
  display: inline-block;
  align-self: flex-start;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-soft);
  padding: 2px 8px;
  border-radius: 999px;
  margin-bottom: 10px;
}
.price {
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 700;
  color: var(--ink);
  margin: 10px 0 4px;
  line-height: 1.1;
}
.price span {
  font-family: var(--font-body);
  font-size: 14px;
  font-weight: 400;
  color: var(--ink-subtle);
}
.plan-desc {
  font-size: 13.5px;
  color: var(--ink-muted);
  margin: 0 0 18px;
}
.plan ul {
  margin: 0 0 22px;
  padding: 0;
  list-style: none;
  flex: 1;
}
.plan li {
  font-size: 13.5px;
  color: var(--ink);
  padding: 6px 0;
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.plan li::before {
  content: "✓";
  color: var(--accent);
  font-weight: 700;
  line-height: 1.4;
}
.status-msg {
  margin-top: 12px;
  font-size: 13px;
  padding: 10px 12px;
  border-radius: 6px;
  display: none;
}
.status-msg.show { display: block; }
.status-msg.ok { background: var(--success-bg); color: var(--success); }
.status-msg.err { background: var(--danger-bg); color: var(--danger); }

.bulk-strip {
  padding: 22px 24px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.bulk-strip > div {
  flex: 1;
  min-width: 0;
}
.bulk-strip p {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--ink-muted);
}

.footer {
  margin-top: 40px;
  border-top: 1px solid var(--border);
  padding: 24px 0 36px;
  font-size: 13px;
  color: var(--ink-subtle);
}
.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.footer-links {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}
.footer-links a { color: var(--ink-subtle); }
.footer-links a:hover { color: var(--ink); }

.account-card {
  max-width: 720px;
  margin: 48px auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 32px;
}
.prose-card {
  max-width: 760px;
  margin: 48px auto;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 32px;
}
.prose-card h2 { font-size: 18px; margin: 22px 0 8px; }
.prose-card p, .prose-card li { color: var(--ink-muted); font-size: 14.5px; }
.key-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  background: var(--surface-muted);
  border-radius: 6px;
  margin: 14px 0;
}
.key-box code {
  font-size: 13px;
  word-break: break-all;
  flex: 1;
}

@media (max-width: 900px) {
  .hero {
    grid-template-columns: minmax(0, 1fr);
    padding: 40px 0 32px;
    gap: 28px;
  }
  .pricing-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .pg-controls {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .bulk-strip {
    flex-direction: column;
    align-items: flex-start;
  }
  .table-wrap table, .table-wrap thead, .table-wrap tbody, .table-wrap tr, .table-wrap td {
    display: block;
    width: 100%;
  }
  .table-wrap thead { display: none; }
  .table-wrap tr {
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
  }
  .table-wrap tr:last-child { border-bottom: 0; }
  .table-wrap td {
    padding: 4px 0;
    border-bottom: 0;
  }
  .table-wrap td[data-label]::before {
    content: attr(data-label) ": ";
    font-weight: 600;
    font-size: 12px;
    color: var(--ink-subtle);
  }
}
@media (max-width: 600px) {
  .wrap { padding: 0 16px; }
  .nav { gap: 12px; }
  .nav .hide-sm { display: none; }
  .stat-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .playground { padding: 16px; }
  .account-card, .prose-card { padding: 20px; margin: 24px 0; }
}
`;

interface LayoutOptions {
  canonicalPath?: string;
  jsonLd?: Record<string, unknown>;
}

const SITE_ORIGIN = "https://marketscope.windseed.app";

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function layout(
  title: string,
  description: string,
  body: string,
  script = "",
  options: LayoutOptions = {},
): string {
  // 统一补充规范链接、社交分享标签与可选结构化数据，便于搜索引擎与 AI 检索读取。
  const canonicalUrl = `${SITE_ORIGIN}${options.canonicalPath ?? "/"}`;
  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(description);
  const safeCanonical = escapeHtmlAttr(canonicalUrl);
  const jsonLdTag = options.jsonLd
    ? `\n<script type="application/ld+json">${JSON.stringify(options.jsonLd).replaceAll("<", "\\u003c")}</script>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeTitle}</title>
<meta name="description" content="${safeDesc}" />
<link rel="canonical" href="${safeCanonical}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="MarketScope MCP" />
<meta property="og:title" content="${safeTitle}" />
<meta property="og:description" content="${safeDesc}" />
<meta property="og:url" content="${safeCanonical}" />
<meta name="twitter:card" content="summary" />
<meta name="twitter:title" content="${safeTitle}" />
<meta name="twitter:description" content="${safeDesc}" />${jsonLdTag}
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet" />
<style>${BASE_CSS}</style>
</head>
<body>
<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="/">
      <span class="brand-mark">M</span>
      <span>MarketScope MCP</span>
    </a>
    <nav class="nav" aria-label="Primary">
      <a class="hide-sm" href="/#playground">Playground</a>
      <a class="hide-sm" href="/#tools">Tools</a>
      <a href="/#pricing">Pricing</a>
      <a class="btn btn-secondary btn-sm" href="/account">API Key</a>
    </nav>
  </div>
</header>
<main class="wrap">
${body}
</main>
<footer class="footer">
  <div class="wrap footer-inner">
    <span>MarketScope MCP · Live market intelligence over Streamable HTTP</span>
    <div class="footer-links">
      <a href="/account">API Key</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
      <a href="/llms.txt" target="_blank" rel="noopener">llms.txt</a>
      <a href="/openapi.json" target="_blank" rel="noopener">OpenAPI</a>
      <a href="https://github.com/WooodHead/marketscope-mcp" target="_blank" rel="noopener">GitHub</a>
      <a href="https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel" target="_blank" rel="noopener">Glama Connector</a>
      <a href="https://apify.com/windseed" target="_blank" rel="noopener">Apify Bulk Actors</a>
    </div>
  </div>
</footer>
${script ? `<script>${script}</script>` : ""}
</body>
</html>`;
}

export function renderLandingHtml(): string {
  const body = `
<section class="hero">
  <div>
    <span class="eyebrow">REMOTE MCP SERVER · STREAMABLE HTTP</span>
    <h1>Live App Store, SaaS pricing &amp; digital product intelligence inside your AI agent.</h1>
    <p class="lede">Connect Claude Code, Cursor, or VS Code in one line. Query 5 proprietary commercial databases directly from chat — no local install, no scraping scripts.</p>
    <div class="endpoint-row">
      <code id="endpoint-url">https://marketscope.windseed.app/mcp</code>
      <button type="button" class="btn btn-secondary btn-sm" id="copy-endpoint">Copy URL</button>
    </div>
    <div class="hero-actions">
      <a class="btn btn-primary" href="#pricing">Get Pro Key — $19</a>
      <a class="btn btn-secondary" href="https://claude.ai/customize/connectors?modal=add-custom-connector&amp;connectorName=MarketScope&amp;connectorUrl=https%3A%2F%2Fmarketscope.windseed.app%2Fmcp" target="_blank" rel="noopener">Add to Claude</a>
      <a class="btn btn-secondary" href="#playground">Try Live Playground</a>
    </div>
    <div class="stat-strip">
      <div class="stat-item"><strong>475,000+</strong><span>Digital products (52 stores)</span></div>
      <div class="stat-item"><strong>31,600+</strong><span>Commercial SaaS pricing pages</span></div>
      <div class="stat-item"><strong>5.3M</strong><span>Apple App Store apps</span></div>
      <div class="stat-item"><strong>2.57M</strong><span>Google Play apps</span></div>
      <div class="stat-item"><strong>310k</strong><span>Chrome extensions</span></div>
    </div>
  </div>

  <div class="panel" aria-label="Client configuration snippets">
    <div class="tab-bar" role="tablist">
      <button type="button" class="tab-btn" role="tab" aria-selected="true" data-tab="claude-code">Claude Code</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="cursor">Cursor</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="desktop">Claude Desktop</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="vscode">VS Code</button>
      <button type="button" class="tab-btn" role="tab" aria-selected="false" data-tab="rest">REST API</button>
    </div>
    <div class="snippet-body">
      <pre class="snippet-pre" id="config-snippet"></pre>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <span style="font-size:12.5px;color:var(--ink-subtle);">No key needed for Free tier (2 calls/day).</span>
        <button type="button" class="btn btn-secondary btn-sm" id="copy-snippet">Copy config</button>
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
        <span style="font-size:12px;color:var(--ink-subtle);">Official MCP Registry · Glama Grade A (6 tools)</span>
        <a href="https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;">
          <img src="https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel/badges/score.svg" alt="MarketScope MCP connector score on Glama" height="22" style="display:block;" />
        </a>
      </div>
    </div>
  </div>
</section>

<section class="section" id="playground">
  <div class="section-head">
    <h2>Live tool playground</h2>
    <p>Run a real Free-tier query against our production APIs right here in your browser.</p>
  </div>
  <div class="playground">
    <div class="pg-presets" aria-label="Sample queries">
      <button type="button" class="preset-pill" data-tool="search_digital_products" data-query="notion">Gumroad &amp; Notion templates</button>
      <button type="button" class="preset-pill" data-tool="get_trending_digital_products" data-query="">Trending digital movers</button>
      <button type="button" class="preset-pill" data-tool="search_saas_pricing" data-query="seo">SEO SaaS pricing</button>
      <button type="button" class="preset-pill" data-tool="get_saas_competitors" data-query="ahrefs.com">Ahrefs competitors</button>
      <button type="button" class="preset-pill" data-tool="search_app_store_and_play" data-query="habit">iOS habit trackers</button>
      <button type="button" class="preset-pill" data-tool="search_chrome_extensions" data-query="shopify">Shopify Chrome extensions</button>
    </div>
    <form id="pg-form" class="pg-controls">
      <div class="field">
        <label for="pg-tool">MCP tool</label>
        <select id="pg-tool" class="select">
          <option value="search_digital_products">search_digital_products</option>
          <option value="get_trending_digital_products">get_trending_digital_products</option>
          <option value="search_saas_pricing">search_saas_pricing</option>
          <option value="get_saas_competitors">get_saas_competitors</option>
          <option value="search_app_store_and_play">search_app_store_and_play</option>
          <option value="search_chrome_extensions">search_chrome_extensions</option>
        </select>
      </div>
      <div class="field">
        <label for="pg-query" id="pg-query-label">Search keyword</label>
        <input id="pg-query" class="input" type="text" value="notion" placeholder="e.g. notion, seo, ahrefs.com" />
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="submit" class="btn btn-primary" id="pg-run">Run Live Query</button>
        <button type="button" class="btn btn-secondary" id="pg-export">Export 50-Row CSV · $19</button>
      </div>
    </form>
    <div id="pg-export-status" class="status-msg" role="status" aria-live="polite" style="margin-bottom:12px;"></div>
    <div class="pg-output-meta">
      <span id="pg-status">Sample output · Click "Run Live Query" for fresh live data</span>
      <span id="pg-latency"></span>
    </div>
    <pre class="pg-output" id="pg-output">{
  "tier": "free",
  "count": 1,
  "results": [
    {
      "id": "gumroad:vjC4Ge8L35KlrgNJF5QSMw==",
      "platform": "gumroad",
      "title": "Notion Money Academy",
      "url": "https://pascio.gumroad.com/l/nma",
      "creatorName": "Pascio",
      "productFormat": "template",
      "priceUsd": 150,
      "isPaid": true,
      "ratingAvg": 5,
      "ratingCount": 84,
      "salesCount": 1152,
      "estRevenueUsd": "[Pro]",
      "commercialScore": "[Pro]"
    }
  ],
  "upgradeNote": "Free tier returns up to 5 rows with core fields only (2 calls/day). Unlock 50 rows/call, revenue estimates, pricing evidence, tech stack, and 1-star review mining at https://marketscope.windseed.app/#pricing"
}</pre>
  </div>
</section>

<section class="section" id="tools">
  <div class="section-head">
    <h2>Six focused MCP tools</h2>
    <p>Every tool returns clean, structured JSON tailored for LLM research, competitor audits, and product validation.</p>
  </div>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Tool</th>
          <th>Source dataset</th>
          <th>Free (no key)</th>
          <th>Pro API key</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><code>search_digital_products</code></td>
          <td data-label="Dataset">475k+ products across Gumroad, AppSumo, Shopify, Framer &amp; 48 more stores</td>
          <td data-label="Free">5 rows, price, sales, ratings</td>
          <td data-label="Pro">50 rows, est. revenue, commercial score, need tags</td>
        </tr>
        <tr>
          <td><code>get_trending_digital_products</code></td>
          <td data-label="Dataset">Daily snapshot movers &amp; cross-platform niche opportunity scores</td>
          <td data-label="Free">5 movers or niches, momentum</td>
          <td data-label="Pro">50 rows, revenue velocity, opportunity scores &amp; samples</td>
        </tr>
        <tr>
          <td><code>search_saas_pricing</code></td>
          <td data-label="Dataset">31.6k commercial SaaS sites with verified pricing pages</td>
          <td data-label="Free">5 rows, starting price &amp; rank</td>
          <td data-label="Pro">50 rows, payment stack, ad pixels, traffic &amp; backlinks</td>
        </tr>
        <tr>
          <td><code>get_saas_competitors</code></td>
          <td data-label="Dataset">Domain pricing breakdown + closest commercial competitors</td>
          <td data-label="Free">Target summary + 3 peers</td>
          <td data-label="Pro">Pricing evidence snippets, traffic history &amp; 20 peers</td>
        </tr>
        <tr>
          <td><code>search_app_store_and_play</code></td>
          <td data-label="Dataset">5.3M Apple App Store + 2.57M Google Play listings &amp; reviews</td>
          <td data-label="Free">5 apps, rating &amp; IAP flag</td>
          <td data-label="Pro">50 apps, IAP ranges &amp; 1-star review pain-point mining</td>
        </tr>
        <tr>
          <td><code>search_chrome_extensions</code></td>
          <td data-label="Dataset">310k Chrome Web Store extensions + 530k user reviews</td>
          <td data-label="Free">5 items, users &amp; ratings</td>
          <td data-label="Pro">50 items, 7d growth signals &amp; negative review mining</td>
        </tr>
      </tbody>
    </table>
  </div>
</section>

<section class="section" id="pricing">
  <div class="section-head">
    <h2>Simple, honest pricing</h2>
    <p>Start free with zero signup. Upgrade with instant checkout when you need full rows, revenue estimates, tech stack, and review mining.</p>
  </div>
  <div class="pricing-grid">
    <div class="plan">
      <h3>Free</h3>
      <div class="price">$0</div>
      <p class="plan-desc">Test inside Claude or Cursor without creating an account.</p>
      <ul>
        <li>2 tool calls per day</li>
        <li>Up to 5 rows per call</li>
        <li>Core listing &amp; pricing fields</li>
        <li>No API key required</li>
      </ul>
      <a class="btn btn-secondary" href="#playground">Use Free Endpoint</a>
    </div>

    <div class="plan">
      <h3>Credit Pack</h3>
      <div class="price">$19 <span>one-time</span></div>
      <p class="plan-desc">Ideal for product validation sprints and one-off market audits.</p>
      <ul>
        <li>500 Pro tool calls (no expiry)</li>
        <li>Up to 50 rows per call</li>
        <li>Revenue estimates &amp; commercial scores</li>
        <li>Pricing evidence, tech &amp; payment stack</li>
        <li>1-star review pain-point mining</li>
      </ul>
      <button type="button" class="btn btn-secondary" data-checkout-plan="pack">Buy 500-Call Pack</button>
    </div>

    <div class="plan plan-featured">
      <span class="plan-badge">BEST FOR DAILY RESEARCH</span>
      <h3>Pro Monthly</h3>
      <div class="price">$19 <span>/ month</span></div>
      <p class="plan-desc">For founders, product teams, and AI agents running daily lookups.</p>
      <ul>
        <li>2,000 Pro tool calls per month</li>
        <li>Up to 50 rows per call</li>
        <li>Full revenue, traffic &amp; competitor stack</li>
        <li>Pricing evidence &amp; review mining</li>
        <li>Cancel anytime</li>
      </ul>
      <button type="button" class="btn btn-primary" data-checkout-plan="pro">Start Pro Monthly</button>
    </div>
  </div>
  <div id="checkout-status" class="status-msg" role="status" aria-live="polite"></div>
  <p style="margin:12px 0 0;font-size:13px;color:var(--ink-subtle);">Instant API key after checkout · 14-day refund guarantee.</p>
</section>

<section class="section" style="padding-top:16px;">
  <div class="bulk-strip">
    <div>
      <h3>Need 10,000+ row bulk exports?</h3>
      <p>Use our dedicated Apify Store actors for automated CSV/JSON scraping jobs across Digital Products, SaaS Pricing, App Store, Google Play, and Chrome Web Store.</p>
    </div>
    <a class="btn btn-secondary" href="https://apify.com/windseed" target="_blank" rel="noopener">Open Apify Store Actors</a>
  </div>
</section>
`;

  const script = `
(function() {
  var ENDPOINT = "https://marketscope.windseed.app/mcp";
  var SNIPPETS = {
    "claude-code": "claude mcp add --transport http marketscope " + ENDPOINT,
    "cursor": JSON.stringify({
      mcpServers: {
        marketscope: { url: ENDPOINT }
      }
    }, null, 2),
    "desktop": JSON.stringify({
      mcpServers: {
        marketscope: {
          command: "npx",
          args: ["-y", "mcp-remote", ENDPOINT]
        }
      }
    }, null, 2),
    "vscode": JSON.stringify({
      servers: {
        marketscope: { type: "http", url: ENDPOINT }
      }
    }, null, 2),
    "rest": [
      "curl -s -X POST https://marketscope.windseed.app/api/v1/query \\\\",
      "  -H 'Content-Type: application/json' \\\\",
      "  -d '{\\"tool\\":\\"search_saas_pricing\\",\\"arguments\\":{\\"query\\":\\"crm\\",\\"limit\\":3}}'",
      "# OpenAPI 3.1: https://marketscope.windseed.app/openapi.json"
    ].join("\\n")
  };

  var snippetEl = document.getElementById("config-snippet");
  var currentTab = "claude-code";
  function renderTab(tab) {
    currentTab = tab;
    snippetEl.textContent = SNIPPETS[tab] || SNIPPETS["claude-code"];
    var btns = document.querySelectorAll(".tab-btn");
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute("aria-selected", btns[i].getAttribute("data-tab") === tab ? "true" : "false");
    }
  }
  renderTab("claude-code");

  document.querySelectorAll(".tab-btn").forEach(function(btn) {
    btn.addEventListener("click", function() {
      renderTab(btn.getAttribute("data-tab"));
    });
  });

  function copyText(text, btn, label) {
    navigator.clipboard.writeText(text).then(function() {
      var orig = btn.textContent;
      btn.textContent = label || "Copied";
      setTimeout(function() { btn.textContent = orig; }, 1400);
    }).catch(function() {});
  }
  document.getElementById("copy-endpoint").addEventListener("click", function(e) {
    copyText(ENDPOINT, e.currentTarget, "Copied");
  });
  document.getElementById("copy-snippet").addEventListener("click", function(e) {
    copyText(SNIPPETS[currentTab], e.currentTarget, "Copied");
  });

  var toolSel = document.getElementById("pg-tool");
  var queryInput = document.getElementById("pg-query");
  var queryLabel = document.getElementById("pg-query-label");
  var statusEl = document.getElementById("pg-status");
  var latencyEl = document.getElementById("pg-latency");
  var outEl = document.getElementById("pg-output");
  var runBtn = document.getElementById("pg-run");

  function syncLabel() {
    var t = toolSel.value;
    if (t === "get_saas_competitors") {
      queryLabel.textContent = "Domain name";
      queryInput.placeholder = "e.g. ahrefs.com";
    } else if (t === "get_trending_digital_products") {
      queryLabel.textContent = "Optional keyword (blank for top movers)";
      queryInput.placeholder = "Leave blank for daily movers";
    } else {
      queryLabel.textContent = "Search keyword";
      queryInput.placeholder = "e.g. notion, seo, habit, shopify";
    }
  }
  toolSel.addEventListener("change", syncLabel);

  async function runQuery() {
    var tool = toolSel.value;
    var q = queryInput.value.trim();
    var args = {};
    if (tool === "get_saas_competitors") {
      args = { domain: q || "ahrefs.com" };
    } else if (tool === "get_trending_digital_products") {
      args = { mode: q ? "niches" : "movers", query: q || undefined, limit: 3 };
    } else {
      args = { query: q || "notion", limit: 3 };
    }
    runBtn.disabled = true;
    statusEl.textContent = "Running " + tool + "...";
    latencyEl.textContent = "";
    var t0 = performance.now();
    try {
      var res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: tool, arguments: args })
      });
      var data = await res.json();
      var ms = Math.round(performance.now() - t0);
      latencyEl.textContent = ms + " ms";
      if (!res.ok || data.isError) {
        statusEl.textContent = "Query returned notice";
      } else {
        statusEl.textContent = "Success · Live upstream response";
      }
      outEl.textContent = typeof data.text === "string" ? data.text : JSON.stringify(data, null, 2);
    } catch (err) {
      statusEl.textContent = "Request failed";
      outEl.textContent = String(err);
    } finally {
      runBtn.disabled = false;
    }
  }

  document.getElementById("pg-form").addEventListener("submit", function(e) {
    e.preventDefault();
    runQuery();
  });

  var exportBtn = document.getElementById("pg-export");
  var exportMsg = document.getElementById("pg-export-status");
  if (exportBtn) {
    exportBtn.addEventListener("click", async function() {
      var tool = toolSel.value;
      var q = queryInput.value.trim();
      var args = tool === "get_saas_competitors"
        ? { domain: q || "ahrefs.com" }
        : tool === "get_trending_digital_products"
          ? { mode: q ? "niches" : "movers", query: q || undefined }
          : { query: q || "notion" };
      exportBtn.disabled = true;
      var orig = exportBtn.textContent;
      exportBtn.textContent = "Preparing CSV...";
      exportMsg.className = "status-msg";
      try {
        var res = await fetch("/api/export.csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ tool: tool, arguments: args })
        });
        if (res.status === 402) {
          exportMsg.textContent = "Full 50-row CSV with revenue estimates, pricing evidence & tech stack unlocks with the $19 Credit Pack. Opening checkout...";
          exportMsg.className = "status-msg show ok";
          var cr = await fetch("/api/account/guest-checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId: "marketscope-mcp", planSlug: "pack", source: "playground_csv" })
          });
          var cd = await cr.json();
          if (cd && cd.checkoutUrl) {
            window.location.href = cd.checkoutUrl;
            return;
          }
          exportMsg.textContent = "Full 50-row CSV requires the $19 Credit Pack or $19/mo Pro plan. See pricing below.";
          exportMsg.className = "status-msg show err";
          return;
        }
        if (!res.ok) {
          exportMsg.textContent = "Export failed right now. Please try again shortly.";
          exportMsg.className = "status-msg show err";
          return;
        }
        var blob = await res.blob();
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "marketscope-" + tool + ".csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        exportMsg.textContent = "Downloaded 50-row CSV for " + tool + ".";
        exportMsg.className = "status-msg show ok";
      } catch (err) {
        exportMsg.textContent = "Network error while exporting CSV.";
        exportMsg.className = "status-msg show err";
      } finally {
        exportBtn.disabled = false;
        exportBtn.textContent = orig;
      }
    });
  }

  document.querySelectorAll(".preset-pill").forEach(function(pill) {
    pill.addEventListener("click", function() {
      toolSel.value = pill.getAttribute("data-tool");
      queryInput.value = pill.getAttribute("data-query") || "";
      syncLabel();
      runQuery();
    });
  });

  var checkoutMsg = document.getElementById("checkout-status");
  document.querySelectorAll("[data-checkout-plan]").forEach(function(btn) {
    btn.addEventListener("click", async function() {
      var planSlug = btn.getAttribute("data-checkout-plan");
      btn.disabled = true;
      var orig = btn.textContent;
      btn.textContent = "Opening checkout...";
      checkoutMsg.className = "status-msg";
      try {
        var res = await fetch("/api/account/guest-checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: "marketscope-mcp",
            planSlug: planSlug,
            source: "marketscope_landing"
          })
        });
        var data = await res.json();
        if (data && data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        if (data && data.alreadyOwned) {
          window.location.href = "/account";
          return;
        }
        checkoutMsg.textContent = "Unable to start checkout right now. Please try again shortly.";
        checkoutMsg.className = "status-msg show err";
      } catch (err) {
        checkoutMsg.textContent = "Network error while creating checkout session.";
        checkoutMsg.className = "status-msg show err";
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    });
  });
})();
`;

  // 首页输出准确的免费额度与收费方案结构化数据，帮助 AI 搜索与搜索引擎正确引用。
  const landingJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "MarketScope MCP",
    url: `${SITE_ORIGIN}/`,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any (Remote Streamable HTTP MCP / REST API)",
    description:
      "Remote Streamable HTTP MCP server querying 475k+ digital products (52 stores), 31.6k SaaS pricing pages, 5.3M iOS apps, 2.57M Android apps, and 310k Chrome extensions.",
    offers: [
      {
        "@type": "Offer",
        name: "Free Tier",
        price: "0",
        priceCurrency: "USD",
        description: "2 calls/day, up to 5 rows/call, core fields, no API key required.",
      },
      {
        "@type": "Offer",
        name: "Credit Pack",
        price: "19",
        priceCurrency: "USD",
        description: "One-time pack of 500 Pro tool calls with up to 50 rows/call and full fields.",
      },
      {
        "@type": "Offer",
        name: "Pro Monthly",
        price: "19",
        priceCurrency: "USD",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "19",
          priceCurrency: "USD",
          unitText: "MONTH",
        },
        description: "2,000 Pro tool calls per calendar month with up to 50 rows/call and CSV export.",
      },
    ],
  };

  return layout(
    "MarketScope MCP — App Store, SaaS Pricing & Digital Product Intelligence",
    "Remote Streamable HTTP MCP server querying 475k+ digital products (52 stores), 31.6k SaaS pricing pages, 5.3M iOS apps, 2.57M Android apps, and 310k Chrome extensions.",
    body,
    script,
    { canonicalPath: "/", jsonLd: landingJsonLd },
  );
}

export function renderAccountHtml(): string {
  const body = `
<section class="account-card">
  <span class="eyebrow">API KEY &amp; BILLING</span>
  <h1>Manage your MarketScope MCP key</h1>
  <p class="lede" style="margin-bottom:20px;">Sign in with the same Google account email used at checkout to create, copy, or rotate your Pro API key.</p>
  <div id="acct-banner" class="status-msg" role="status"></div>
  <div id="acct-root">
    <p style="color:var(--ink-subtle);">Checking account status...</p>
  </div>
</section>
`;

  const script = `
(function() {
  var root = document.getElementById("acct-root");
  var banner = document.getElementById("acct-banner");
  if (location.search.indexOf("checkout=done") >= 0) {
    banner.textContent = "Payment received. Sign in with your checkout email below to generate your Pro API key.";
    banner.className = "status-msg show ok";
  }

  function showSignedOut() {
    var returnTo = encodeURIComponent("https://marketscope.windseed.app/account");
    root.innerHTML =
      '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;">' +
      '<a class="btn btn-primary" href="/api/account/google/start?returnTo=' + returnTo + '">Sign in with Google</a>' +
      '<a class="btn btn-secondary" href="/#pricing">View Pricing ($19)</a>' +
      '</div>';
  }

  async function startCheckout(planSlug, btn) {
    btn.disabled = true;
    try {
      var res = await fetch("/api/account/guest-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: "marketscope-mcp", planSlug: planSlug, source: "marketscope_account" })
      });
      var data = await res.json();
      if (data && data.checkoutUrl) {
        location.href = data.checkoutUrl;
        return;
      }
      banner.textContent = "Could not open checkout session right now.";
      banner.className = "status-msg show err";
    } catch (e) {
      banner.textContent = "Network error while starting checkout.";
      banner.className = "status-msg show err";
    } finally {
      btn.disabled = false;
    }
  }

  async function loadAccount() {
    try {
      var res = await fetch("/api/keys", { credentials: "same-origin" });
      if (!res.ok) { showSignedOut(); return; }
      var data = await res.json();
      if (!data.signedIn) { showSignedOut(); return; }

      var html = '<p style="margin:0 0 12px;">Signed in as <strong>' +
        escapeHtml(data.email) + '</strong> · Plan: <strong>' +
        escapeHtml(data.active ? (data.planSlug || "pro").toUpperCase() : "FREE") +
        '</strong></p>';

      if (!data.active) {
        html += '<p style="color:var(--ink-muted);margin:0 0 16px;">No active Pro plan or Credit Pack found on this account yet.</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:20px;">' +
          '<button type="button" class="btn btn-primary" id="buy-pro">Start Pro Monthly ($19/mo)</button>' +
          '<button type="button" class="btn btn-secondary" id="buy-pack">Buy 500-Call Pack ($19)</button>' +
          '<button type="button" class="btn btn-secondary" id="sign-out">Sign out</button>' +
          '</div>';
      } else {
        html += '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:18px;">' +
          '<button type="button" class="btn btn-primary" id="gen-key">Generate New API Key</button>' +
          '<button type="button" class="btn btn-secondary" id="sign-out">Sign out</button>' +
          '</div>' +
          '<div id="new-key-slot"></div>';
        if (Array.isArray(data.keys) && data.keys.length > 0) {
          html += '<h3 style="margin:18px 0 8px;">Active keys</h3>';
          data.keys.forEach(function(k) {
            html += '<div class="key-box"><code>' + escapeHtml(k.key_prefix) + '</code>' +
              '<span style="font-size:12.5px;color:var(--ink-subtle);">Calls: ' + Number(k.total_calls || 0) + '</span></div>';
          });
        }
      }
      root.innerHTML = html;

      var signOut = document.getElementById("sign-out");
      if (signOut) signOut.addEventListener("click", async function() {
        await fetch("/api/account/logout", { method: "POST" });
        location.reload();
      });
      var buyPro = document.getElementById("buy-pro");
      if (buyPro) buyPro.addEventListener("click", function() { startCheckout("pro", buyPro); });
      var buyPack = document.getElementById("buy-pack");
      if (buyPack) buyPack.addEventListener("click", function() { startCheckout("pack", buyPack); });
      var genKey = document.getElementById("gen-key");
      if (genKey) genKey.addEventListener("click", async function() {
        genKey.disabled = true;
        try {
          var kr = await fetch("/api/keys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rotate: false })
          });
          var kd = await kr.json();
          if (kd.ok && kd.apiKey) {
            var slot = document.getElementById("new-key-slot");
            var cliCmd = "claude mcp add --transport http marketscope https://marketscope.windseed.app/mcp --header \\"Authorization: Bearer " + kd.apiKey + "\\"";
            slot.innerHTML = '<div class="status-msg show ok" style="margin-bottom:10px;">Save this key now — it will not be shown again.</div>' +
              '<div class="key-box"><code id="fresh-key">' + escapeHtml(kd.apiKey) + '</code>' +
              '<button type="button" class="btn btn-secondary btn-sm" id="copy-fresh">Copy key</button></div>' +
              '<pre class="snippet-pre" style="margin-top:10px;">' + escapeHtml(cliCmd) + '</pre>';
            document.getElementById("copy-fresh").addEventListener("click", function(ev) {
              navigator.clipboard.writeText(kd.apiKey);
              ev.currentTarget.textContent = "Copied";
            });
          } else {
            banner.textContent = kd.error || "Could not generate key.";
            banner.className = "status-msg show err";
          }
        } finally {
          genKey.disabled = false;
        }
      });
    } catch (e) {
      showSignedOut();
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, function(c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  loadAccount();
})();
`;

  return layout(
    "API Key & Account — MarketScope MCP",
    "Sign in to create and manage your MarketScope MCP Pro API key.",
    body,
    script,
    { canonicalPath: "/account" },
  );
}

export function renderPrivacyHtml(): string {
  return layout(
    "Privacy Policy — MarketScope MCP",
    "How MarketScope MCP handles API requests, hashed IP rate limiting, and billing accounts.",
    `<article class="prose-card">
      <span class="eyebrow">PRIVACY POLICY</span>
      <h1>MarketScope MCP Privacy Policy</h1>
      <p>Last updated: December 29, 2026.</p>
      <h2>What we collect</h2>
      <ul>
        <li>For Free-tier MCP requests, we compute a one-way SHA-256 hash of the connecting IP solely to enforce the 2-call daily quota. Raw IP addresses are not stored in our database.</li>
        <li>For Pro accounts, we store your Google account identifier, email address, active plan status, and a SHA-256 hash of each API key.</li>
        <li>Tool query counts are logged in aggregate to prevent abuse and monitor reliability.</li>
      </ul>
      <h2>Payments</h2>
      <p>Payments are processed directly by Dodo Payments. MarketScope MCP never receives or stores your payment card details.</p>
      <h2>Data sources</h2>
      <p>Query results come from publicly listed commercial product, pricing, app store, and extension metadata indexed by WindSeed data services.</p>
    </article>`,
    "",
    { canonicalPath: "/privacy" },
  );
}

export function renderTermsHtml(): string {
  return layout(
    "Terms of Service — MarketScope MCP",
    "Usage terms, quotas, and subscription cancellation policy for MarketScope MCP.",
    `<article class="prose-card">
      <span class="eyebrow">TERMS OF SERVICE</span>
      <h1>MarketScope MCP Terms of Service</h1>
      <p>Last updated: December 29, 2026.</p>
      <h2>Permitted use</h2>
      <p>You may use MarketScope MCP outputs for market research, competitor benchmarking, internal analysis, and AI-agent workflows. Automated reselling of raw API responses without written permission is prohibited.</p>
      <h2>Plans &amp; quotas</h2>
      <ul>
        <li>Free tier: 2 tool calls per day, up to 5 rows per call, core fields only.</li>
        <li>Credit Pack ($19 one-time): 500 Pro tool calls with full fields and up to 50 rows per call.</li>
        <li>Pro Monthly ($19/month): 2,000 Pro tool calls per calendar month. Cancel anytime before the next billing cycle.</li>
      </ul>
      <h2>Availability</h2>
      <p>We aim for high availability across all 5 upstream datasets, though data freshness and estimates are provided as-is without financial or legal warranty.</p>
    </article>`,
    "",
    { canonicalPath: "/terms" },
  );
}
