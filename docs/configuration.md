# Configuration

| Variable | Default | Meaning |
|---|---|---|
| `MCP_TOKEN` | none (required) | Shared secret, at least 32 characters. The server refuses to start without it. |
| `MCP_PORT` | `8765` | Listen port (binds 127.0.0.1 only). |
| `MCP_WORKSPACE` | `$HOME` | Root directory for file tools. |
| `MCP_ALLOW_SHELL` | enabled | Set to `0` to disable `exec` and shell-dependent tools such as `plugin_run`. |
| `MCP_DB` | `~/.termux-mcp/agent.db` | SQLite database path. |

Never commit a real `.env`. `.env` is git-ignored; use `.env.example` as a template.
