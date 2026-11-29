# Release receipt explorer

This MCP App Foundry reference ships a decision-ledger demo, a read-only remote MCP tool and an embeddable MCP Apps view. The browser and tool use the same five synthetic release records. Operators can filter by outcome and inspect a check, its evidence and the next action. Clients with text-only support receive the same decision and next-action information.

## Run from a clean checkout

Use Node 24 and the pinned pnpm version. Run these commands from the repository root.

```sh
corepack enable
cd packages/server/examples/edge-receipts
pnpm install --frozen-lockfile
pnpm test
pnpm dev --port 8787
```

Open [the local explorer](http://localhost:8787/) or [the health route](http://localhost:8787/health). The browser demo uses no secret.

To enable remote MCP locally, add a new test-only credential to the ignored `.dev.vars` in this directory. Generate its value with `node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))"`. Write the value as `EDGE_MCP_TOKEN=...`, restart the process and use a Streamable HTTP client capable of setting `Authorization: Bearer <token>`.

Call `edge_receipts_list` with `{"outcome":"held"}` to get two sample decisions. An MCP Apps host can read `ui://starlight-edge-receipts/explorer.html` for the interactive view. The Worker explicitly denies requests carrying an HTTP Origin header. Use a server-side MCP client.

## Customer-owned deployment

Review Cloudflare's [CLI installation and authentication](https://developers.cloudflare.com/cf/get-started/install/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/). From this directory, run `pnpm build` for a no-upload dry run, then authenticate, select an account and run `pnpm deploy`. The reference needs only a Worker. It makes no model calls and has no database, queue, or object storage bindings.

On the selected Worker, set `EDGE_MCP_TOKEN` as a Cloudflare secret. Confirm that requests without the token fail, then check `initialize`, `tools/list`, `tools/call` and `resources/read` with an authorized server-side client. Rotate the token by replacing that secret. Removing the secret disables MCP and leaves the synthetic browser demo accessible. Roll back to the previous Worker version through Cloudflare's version history if the build fails verification. Remove the Worker when retiring the installation.

The shared token is intended for one customer-owned deployment. An installation using real release data needs authenticated user identities, per-tenant authorization, retention controls, and ingress rate limiting. Remote-host OAuth and catalog distribution require separate acceptance.

## License and provenance

The reference uses the repository's MIT license. Its fixture text and interface are original. The MCP server package uses Apache-2.0 and Zod uses MIT. The standalone lock pins these packages and build tooling. See the [MCP Apps specification](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx) and [Cloudflare Workers terms and documentation](https://developers.cloudflare.com/workers/) for the separate protocol and runtime.

## Release history

- **0.1.0 candidate** introduces the browser explorer, remote fixture tool and MCP Apps resource. This source example currently has no published package, protected hosted preview, hosted-client qualification, checkout or support contract.
