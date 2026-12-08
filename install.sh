#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
pkg update -y
pkg install -y rust git cloudflared
mkdir -p "$HOME/mcp-workspace"
cd "$(dirname "$0")"
cargo build --release
echo
echo "Build complete. Next: create a strong token and run start.sh"
