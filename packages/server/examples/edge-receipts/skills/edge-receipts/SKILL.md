---
name: edge-receipts
description: Verify the Starlight release receipt MCP starter against its synthetic fixtures and check its browser and MCP Apps surfaces.
---

From `packages/server/examples/edge-receipts`, run `pnpm install --frozen-lockfile`, `pnpm test`, and `pnpm build`.

Open the local browser demo at `http://localhost:8787/`. Tab through the outcome filters, select Held, and inspect both decisions. Test the same interaction at mobile and desktop widths.

With a temporary server-side credential, use Streamable HTTP to initialize against `/mcp`, list the tools, call `edge_receipts_list` with `{"outcome":"held"}`, and read the returned UI resource. Record the exact revision, runtime, host and results. Keep fixture evidence labeled synthetic and omit credentials. The browser demo requires no token or hosted provider calls.
