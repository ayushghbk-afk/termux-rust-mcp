# Termux Rust MCP Server (debug build)

MCP Streamable HTTP server for a spare Android phone running Termux. Listens on 127.0.0.1:8765 only; expose via Cloudflare Tunnel.

## Tools
- `exec` – run any shell command (`sh -c`), timeout 60s default / 600s max. Disable with `MCP_ALLOW_SHELL=0`.
- `system_info`, `list_files`, `read_file`, `write_file`, `run_diagnostic`

File tools are confined to the workspace (default `$HOME`; override with `MCP_WORKSPACE`). `exec` is NOT sandboxed: it can do anything Termux can.

## Auth
Either works:
- `Authorization: Bearer <token>` on `/mcp`
- the token in the URL path: `/mcp/<token>` (use this for Claude's custom connector, which can't send custom headers)

Anyone with the URL has a shell on the phone. Keep it secret, use a spare device, stop the tunnel when done.

## Run
```bash
cd ~/termux-rust-mcp
chmod +x *.sh
./install.sh      # once: installs rust, git, cloudflared, builds
./run-all.sh      # starts server + tunnel, prints connector URL
```
Quick tunnel URLs change on every restart, so re-add the connector each time.
Logs: `~/mcp-server.log`, `~/cloudflared.log`.
