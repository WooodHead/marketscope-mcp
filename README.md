# MarketScope MCP

Remote Streamable HTTP MCP server giving AI agents live access to 5 proprietary commercial intelligence databases:

- **259,000+ digital products** across 33 marketplaces (Gumroad, AppSumo, Shopify, Framer, Webflow, JetBrains, Skool, and more)
- **31,600+ commercial SaaS websites** with verified pricing pages, payment stack, marketing signals, and traffic ranks
- **5.3M Apple App Store apps** with IAP flags and user reviews
- **2.57M Google Play apps** with install bands, ratings, and IAP ranges
- **310,000+ Chrome Web Store extensions** with user growth signals and 530k reviews

Live playground & pricing: **https://marketscope.windseed.app** · Rated **A** on Glama · Indexed on the Official MCP Registry & TensorBlock.

[![Add to Claude](https://img.shields.io/badge/Add_to-Claude-D97757?logo=claude&logoColor=white)](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=MarketScope&connectorUrl=https%3A%2F%2Fmarketscope.windseed.app%2Fmcp)
[![MarketScope MCP connector](https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-wooodhead-marketscope-mcp-f7204e0b/badge.svg)](https://www.tensorblock.co/mcp/servers/github-wooodhead-marketscope-mcp-f7204e0b)


## Glama MCP Server Listing

[![WooodHead/marketscope-mcp MCP server](https://glama.ai/mcp/servers/WooodHead/marketscope-mcp/badges/score.svg)](https://glama.ai/mcp/servers/WooodHead/marketscope-mcp)

View this server on [Glama](https://glama.ai/mcp/servers/WooodHead/marketscope-mcp) (or via its [Glama remote connector listing](https://glama.ai/mcp/connectors/io.github.WooodHead/market-intel), rated **A**) to:

- browse the 6 live market intelligence tools and inspect quality checks
- test the server online with [MCP Inspector](https://glama.ai/mcp/inspector)

## Quick Connect

Endpoint: `https://marketscope.windseed.app/mcp` (no API key needed for Free tier: 10 calls/day, max 5 rows/call).

### Claude Code
```bash
claude mcp add --transport http marketscope https://marketscope.windseed.app/mcp
```

### Cursor (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "marketscope": {
      "url": "https://marketscope.windseed.app/mcp"
    }
  }
}
```

### Claude Desktop
```json
{
  "mcpServers": {
    "marketscope": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://marketscope.windseed.app/mcp"]
    }
  }
}
```

### VS Code (`mcp.json`)
```json
{
  "servers": {
    "marketscope": {
      "type": "http",
      "url": "https://marketscope.windseed.app/mcp"
    }
  }
}
```

## REST API & OpenAPI 3.1 (ChatGPT Actions / n8n / Python)

No MCP client? Query directly over HTTP:

```bash
curl -s -X POST https://marketscope.windseed.app/api/v1/query \
  -H "Content-Type: application/json" \
  -d '{"tool":"search_saas_pricing","arguments":{"query":"crm","limit":3}}'
```

- OpenAPI 3.1 spec: `https://marketscope.windseed.app/openapi.json`
- Pro 50-row CSV export: `POST https://marketscope.windseed.app/api/export.csv` (Bearer Pro API key or active signed-in plan)

## Available Tools

| Tool | Description |
| --- | --- |
| `search_digital_products` | Search digital products across 33 marketplaces (revenue & commercial scores on Pro) |
| `get_trending_digital_products` | Daily rising movers and cross-store niche opportunity scores |
| `search_saas_pricing` | Search commercial SaaS sites by pricing, free tier, payment provider, and traffic |
| `get_saas_competitors` | Inspect a SaaS domain's pricing evidence and closest competitors |
| `search_app_store_and_play` | Search Apple App Store and Google Play apps (1-star review mining on Pro) |
| `search_chrome_extensions` | Search Chrome Web Store extensions (7-day growth signals & reviews on Pro) |

## Pricing

- **Free ($0):** 10 calls/day, up to 5 rows/call, core fields, zero signup
- **Credit Pack ($19 one-time):** 500 Pro calls, up to 50 rows/call, full fields & review mining
- **Pro Monthly ($19/month):** 2,000 Pro calls/month, up to 50 rows/call, cancel anytime

Get a Pro API key: https://marketscope.windseed.app/account

Need 10,000+ row bulk exports? Use our Apify Store actors: https://apify.com/windseed

## License

MIT
