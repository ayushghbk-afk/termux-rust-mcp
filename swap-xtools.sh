#!/data/data/com.termux/files/usr/bin/bash
cd "$HOME/downloads/termux-rust-mcp"
sleep 5
PID=$(pgrep -f '^./target/release/termux-rust-mcp' | head -1)
while IFS= read -r -d '' kv; do case "$kv" in MCP_*=*) export "$kv";; esac; done < /proc/$PID/environ
kill $PID; sleep 2
nohup ./target/release/termux-rust-mcp >> "$HOME/mcp-server.log" 2>&1 &
NEW=$!; sleep 4
if kill -0 $NEW 2>/dev/null; then echo "xtools up pid $NEW"; else
  cp termux-rust-mcp.pre-xtools.bin target/release/termux-rust-mcp
  nohup ./target/release/termux-rust-mcp >> "$HOME/mcp-server.log" 2>&1 &
  echo "rolled back"
fi
