<p align="center"><img src="assets/branding/logo.svg" width="120" alt="WAT Connect logo"></p>

# WAT Connect

**One connection. Every possibility.**
*Connect your AI to your world.*

WAT Connect is a free, self-hosted, open-source [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server by **We Are Tired**. It gives an AI agent one authenticated connection to a real machine: a shell, files, long-running jobs, persistent memory, tasks, and an extension system of skills and plugins.

It runs today on Android (Termux) and is written in Rust. License: **GNU AGPL-3.0**.

> The Cargo package and binary are still named `termux-rust-mcp` so existing scripts keep working.

## Launch video

[Watch the 58-second launch video](assets/video/wat-connect-launch.mp4) (720x1280, with captions in `assets/video/wat-connect-launch.srt`). Storyboard: [assets/video/storyboard.md](assets/video/storyboard.md). The video is an illustration of the architecture; application windows are generic placeholders. Editable source: [assets/3d/source-project](assets/3d/source-project).

## Why WAT Connect exists

Connecting an AI to the tools you already use is still harder than it should be. WAT Connect is a small, auditable server you run yourself: no accounts, no hosted service, no fees. You decide what the agent can reach.

## Features (verified in the code and the smoke test)

- MCP over Streamable HTTP, JSON-RPC 2.0: `initialize`, `ping`, `tools/list`, `tools/call` (protocol version `2025-06-18` accepted and tested).
- 33 built-in tools in 6 groups (see [docs/integrations.md](docs/integrations.md)):
  shell and files, background jobs, persistent memory (SQLite + FTS5), chat cache and tasks, skills and plugins, audit log.
- Token authentication (Bearer header or secret in the URL path), constant-time comparison, minimum 32-character token.
- File tools confined to a workspace directory; writes through symlinks refused; 1 MiB limits.
- Every tool call is written to an audit log (`tool_calls`).
- Plugins you install are listed in `tools/list` next to the built-ins.
- A small web dashboard at `/dash/<token>`.

Not implemented (do not assume): rate limiting, per-tool permissions, multi-user accounts, TLS inside the server (use a tunnel or reverse proxy), or a catalogue of third-party app integrations.

## Architecture

```
AI agent (MCP client)
   |  HTTPS (tunnel / reverse proxy)
   v
WAT Connect  127.0.0.1:8765   /mcp   /mcp/<token>   /dash/<token>
   |-- built-in tools (shell, files, jobs, memory, tasks, skills, plugins, audit)
   |-- SQLite store  ~/.termux-mcp/agent.db
   '-- plugins -> your own commands, exposed as extra tools
```

Details: [docs/architecture.md](docs/architecture.md).

## Installation

On Android with [Termux](https://termux.dev):

```bash
git clone https://github.com/ayushghbk-afk/termux-rust-mcp.git
cd termux-rust-mcp
chmod +x *.sh
./install.sh      # installs rust, git, cloudflared and builds
```

See [docs/installation.md](docs/installation.md).

## Configuration

Set `MCP_TOKEN` (required, 32+ chars). Optional: `MCP_PORT`, `MCP_WORKSPACE`, `MCP_ALLOW_SHELL`, `MCP_DB`. Copy `.env.example`. Full table: [docs/configuration.md](docs/configuration.md).

## Connecting AI agents

Any MCP client that supports Streamable HTTP can connect.

- Clients that can send headers: `POST https://<host>/mcp` with `Authorization: Bearer <token>`.
- Clients that cannot (for example some custom connector UIs): use `https://<host>/mcp/<token>`.

`./run-all.sh` starts the server plus a Cloudflare quick tunnel and prints the URL. Quick-tunnel URLs change on every restart.

## Supported integrations

WAT Connect exposes tools; it does not bundle third-party app connectors. Anything you can run from a shell can be wrapped as a plugin. See [docs/integrations.md](docs/integrations.md).

## Security and permissions

**Anyone holding the URL/token can run commands as the Termux user.** `exec` is not sandboxed. Use a spare device, keep the URL secret, stop the tunnel when idle, and set `MCP_ALLOW_SHELL=0` if the agent does not need a shell. Read [docs/security.md](docs/security.md) before exposing it.

## Roadmap

Ideas, not promises: rate limiting, per-tool allow-lists, desktop Linux packaging, prebuilt release binaries, a plugin registry.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

GNU Affero General Public License v3.0 or later, see [LICENSE](LICENSE). If you run a modified version as a network service, the AGPL requires you to offer its source to its users.

## We Are Tired

A product by **We Are Tired**. *We go beyond profit. We build for people.*
