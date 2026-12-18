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

## v3 additions
- Persistent state in SQLite (`~/.termux-mcp/agent.db`, override with `MCP_DB`; port override `MCP_PORT`).
- `context` (call first), `memory_save/get/search/list/forget` (FTS5), `chat_log/chat_recent` (last 500 turns), `session_save`, `task_add/list/update`.
- `job_start/list/output/kill` for long commands (logs in `~/.termux-mcp/jobs/`), `edit_file`.
- Test: `./smoke.sh` in the dev copy (`~/mcp-workspace/mcp-dev`) runs a scratch server on :8766.

## v3.1 additions
- `tool_calls`: audit log of every MCP call (tool, args, ms, ok, output preview) with per-tool counts, errors and average duration. Filter with `tool`, `errors_only`, `limit`.
- Background jobs are stored in SQLite, so `job_list` shows all jobs (running, finished, killed, failed, gone), including ones started before a restart. `include_finished: false` shows only running jobs.
- Jobs run in their own process group; `job_kill` signals the whole group, so child processes stop too.
- A job whose process disappeared is reported as `gone` instead of `running`.


## v3.2 additions
- Skills: `skill_list`, `skill_read`, `skill_write`, `skill_delete`. Stored as `~/.termux-mcp/skills/<name>/SKILL.md`.
- Plugins: `plugin_list`, `plugin_write`, `plugin_run`, `plugin_delete`. Stored as `~/.termux-mcp/plugins/<name>/plugin.json` plus files. `plugin_run` passes its input as the `PLUGIN_ARGS` env var and needs shell access enabled.
