# Installation

Tested environment: Android 13, aarch64, Termux.

```bash
pkg update && pkg install -y git
git clone https://github.com/ayushghbk-afk/termux-rust-mcp.git
cd termux-rust-mcp
chmod +x *.sh
./install.sh        # rust, git, cloudflared, then cargo build --release
./run-all.sh        # creates ~/.termux-mcp.env with a random token, starts server + tunnel
```

`run-all.sh` prints a connector URL ending in `/mcp/<token>`. Treat it like a password.

Logs: `~/mcp-server.log`, `~/cloudflared.log`.

Verify: `./smoke.sh` starts a scratch server on port 8766 with its own database and exercises initialize, tool listing, auth, memory, tasks, jobs, `exec`, `edit_file` and restart persistence.
