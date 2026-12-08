#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${MCP_TOKEN:?Set MCP_TOKEN first}"
export MCP_WORKSPACE="${MCP_WORKSPACE:-$HOME/mcp-workspace}"
exec ./target/release/termux-rust-mcp
