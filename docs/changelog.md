# Changelog (from the pre-WAT-Connect README)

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
