# Architecture

- **Language/runtime:** Rust 2021, `axum` 0.8, `tokio`, `rusqlite` (bundled SQLite with FTS5).
- **Source:** `src/main.rs` (HTTP, auth, JSON-RPC dispatch, core tools), `src/store.rs` (SQLite: memory, chat, tasks, jobs, audit), `src/ext.rs` (skills, plugins), `src/fs_tools.rs` (file search helpers), `src/dash.html` (dashboard).
- **Transport:** HTTP on `127.0.0.1:<MCP_PORT>` (default 8765). Routes: `/mcp` (Bearer), `/mcp/<token>`, `/dash/<token>`. GET on `/mcp/<token>` returns 405 (no server-initiated stream).
- **Methods:** `initialize` (returns `serverInfo`, `capabilities.tools`, `instructions`), `ping`, `tools/list`, `tools/call`. Unknown methods return JSON-RPC `-32601`; bad arguments `-32602`; tool failures `-32000`.
- **Tool discovery:** `tools/list` returns built-in tools plus every installed plugin.
- **State:** SQLite at `~/.termux-mcp/agent.db` (override `MCP_DB`). Job logs in `~/.termux-mcp/jobs/`. Skills in `~/.termux-mcp/skills/<name>/SKILL.md`. Plugins in `~/.termux-mcp/plugins/<name>/`.
- **Jobs:** `job_start` runs a command in its own process group; state is stored in SQLite so jobs survive a server restart in the listing; a vanished process is reported as `gone`.
- **Errors:** every failure is returned as a JSON-RPC error with a message.
