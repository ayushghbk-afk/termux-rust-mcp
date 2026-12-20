# Security

## Threat model
The token is the only credential. Whoever has it can run any command Termux can (`exec`) and read or write files in the workspace.

## What the code does
- Rejects requests without a valid token (401). Compares tokens in constant time.
- Requires a token of 32+ characters.
- Binds to 127.0.0.1 only; remote access is via a tunnel you control.
- Confines file tools to the workspace, rejects absolute paths and `..`, and refuses writes through symlinks.
- Caps file reads/writes at 1 MiB.
- Logs every call (tool, arguments, duration, success) to `tool_calls`.

## What it does not do
No rate limiting, no per-tool permissions, no TLS termination, no sandboxing of `exec` or plugins.

## Recommendations
Use a spare device. Keep the URL secret and rotate the token if it leaks. Stop the tunnel when idle. Set `MCP_ALLOW_SHELL=0` when a shell is not needed. Do not store third-party credentials in the workspace of an agent you do not trust.
