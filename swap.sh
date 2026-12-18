#!/data/data/com.termux/files/usr/bin/bash
cd "$HOME/downloads/termux-rust-mcp"
sleep 3
PID=$(pgrep -f '^./target/release/termux-rust-mcp' | head -1)
while IFS= read -r -d '' kv; do case "$kv" in MCP_*=*) export "$kv";; esac; done < /proc/$PID/environ
mv target/release/new.bin target/release/termux-rust-mcp
kill $PID; sleep 2
nohup ./target/release/termux-rust-mcp >> "$HOME/mcp-server.log" 2>&1 &
NEW=$!; sleep 4
if kill -0 $NEW 2>/dev/null; then echo "v3.3 up pid $NEW"; else
  cp termux-rust-mcp.v3.2.bin target/release/termux-rust-mcp
  nohup ./target/release/termux-rust-mcp >> "$HOME/mcp-server.log" 2>&1 &
  echo "rolled back to v3.2"
fi
