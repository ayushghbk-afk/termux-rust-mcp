#!/data/data/com.termux/files/usr/bin/bash
cd "$HOME/downloads/termux-rust-mcp"
sleep 5
PID=$(pgrep -f '^./target/release/termux-rust-mcp' | head -1)
[ -n "$PID" ] || { echo "no server found, nothing changed"; exit 1; }
while IFS= read -r -d '' kv; do case "$kv" in MCP_*=*) export "$kv";; esac; done < /proc/$PID/environ
PORT=${MCP_PORT:-8765}
start(){ nohup ./target/release/termux-rust-mcp >> "$HOME/mcp-server.log" 2>&1 & NEW=$!; sleep 4; kill -0 $NEW 2>/dev/null && curl -s -o /dev/null -m 5 "http://127.0.0.1:$PORT/mcp"; }
mv target/release/new.bin target/release/termux-rust-mcp
kill $PID; sleep 2
if start; then echo "image build up pid $NEW"; else
  kill $NEW 2>/dev/null; sleep 1
  cp "$HOME/downloads/mcp-backup-2026-12-16/termux-rust-mcp.bin" target/release/termux-rust-mcp
  start && echo "rolled back" || echo "rollback failed"
fi
