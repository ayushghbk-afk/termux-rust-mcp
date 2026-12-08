#!/data/data/com.termux/files/usr/bin/bash
# Starts the MCP server + Cloudflare quick tunnel and prints the connector URL.
set -euo pipefail
cd "$(dirname "$0")"
ENV="$HOME/.termux-mcp.env"
if [ ! -f "$ENV" ]; then
  printf 'MCP_TOKEN=%s\n' "$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')" > "$ENV"
  chmod 600 "$ENV"
fi
source "$ENV"
export MCP_TOKEN
pkill -f target/release/termux-rust-mcp 2>/dev/null || true
pkill -f "cloudflared tunnel" 2>/dev/null || true
termux-wake-lock 2>/dev/null || true
./start.sh > "$HOME/mcp-server.log" 2>&1 &
sleep 1
cloudflared tunnel --url http://127.0.0.1:8765 > "$HOME/cloudflared.log" 2>&1 &
URL=""
for i in $(seq 1 30); do
  URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$HOME/cloudflared.log" | head -1 || true)
  [ -n "$URL" ] && break
  sleep 1
done
echo
echo "Add this as a custom connector in Claude (keep it secret):"
echo "${URL:-<not found, see ~/cloudflared.log>}/mcp/$MCP_TOKEN"
echo
wait
