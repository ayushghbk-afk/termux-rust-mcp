# Tools and integrations

WAT Connect ships 33 built-in tools. Plugins add more.

| Group | Tools |
|---|---|
| Shell and files | `exec`, `read_file`, `write_file`, `edit_file`, `list_files`, `run_diagnostic`, `system_info` |
| Background jobs | `job_start`, `job_list`, `job_output`, `job_kill` |
| Memory | `memory_save`, `memory_get`, `memory_search`, `memory_list`, `memory_forget` |
| Chat and tasks | `context`, `chat_log`, `chat_recent`, `session_save`, `task_add`, `task_list`, `task_update` |
| Skills | `skill_list`, `skill_read`, `skill_write`, `skill_install`, `skill_delete` |
| Plugins | `plugin_list`, `plugin_write`, `plugin_run`, `plugin_delete` |
| Audit | `tool_calls` |

## Plugins

A plugin is a folder in `~/.termux-mcp/plugins/<name>/` with a `plugin.json` and a shell command. Input arrives in the `PLUGIN_ARGS` environment variable as JSON. Installed plugins appear in `tools/list` automatically. Plugins need shell access enabled.

This repository does not ship third-party service connectors. Connect services by writing plugins for the tools you already use.
