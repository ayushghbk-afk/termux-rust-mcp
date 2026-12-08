#!/bin/sh
# Smoke test for termux-rust-mcp 3.0. Starts a scratch server on :8766 with its own DB.
cd "$(dirname "$0")"
T=$PWD/scratch
rm -rf "$T"; mkdir -p "$T"
export MCP_TOKEN=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
export MCP_PORT=8766 MCP_DB=$T/t.db MCP_WORKSPACE=$T
./target/release/termux-rust-mcp > "$T/srv.log" 2>&1 &
SRV=$!
sleep 2
rpc() {
  curl -s http://127.0.0.1:8766/mcp -H "Authorization: Bearer $MCP_TOKEN" \
    -H 'Content-Type: application/json' -H 'Accept: application/json' -d "$1"
}
t() {
  rpc "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"$1\",\"arguments\":$2}}" |
  python3 -c 'import sys,json
d=json.load(sys.stdin)
print(d["result"]["content"][0]["text"] if "result" in d else "ERR "+json.dumps(d["error"]))' 2>&1
}
h() { echo; echo "== $1"; }

h init; rpc '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}' | cut -c1-160
h tools; rpc '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' | python3 -c 'import sys,json; print(len(json.load(sys.stdin)["result"]["tools"]),"tools")'
h "auth: no token (expect 401)"; curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8766/mcp -d '{}'
h "auth: GET (expect 405 with token)"; curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8766/mcp/$MCP_TOKEN
h "url-secret auth works"; curl -s http://127.0.0.1:8766/mcp/$MCP_TOKEN -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"ping"}'; echo
h "empty context"; t context '{}'
h "memory_save x3"
t memory_save '{"key":"project/termux-mcp","content":"Rust MCP server on the scrap phone, exposed via cloudflare quick tunnel","tags":"Project, Termux","importance":5}'
t memory_save '{"key":"pref/video","content":"Deliver finished videos as MP4 not WebM","importance":4}'
t memory_save '{"key":"pref/video","content":"Deliver finished videos as MP4, never WebM","importance":4}'
h "search: tunnel cloud (prefix)"; t memory_search '{"query":"tunnel cloud"}'
h "search: update replaced fts text (webm) + old text gone (not webm)"; t memory_search '{"query":"never"}' | head -4
h "search: hostile FTS syntax"; t memory_search '{"query":"mp4\" OR (x* NEAR"}' | head -3
h "list tag termux"; t memory_list '{"tag":"termux"}' | head -6
h "get"; t memory_get '{"key":"pref/video"}'
h "forget + search gone"; t memory_forget '{"key":"pref/video"}'; t memory_search '{"query":"never"}'
h "forget missing (expect ERR)"; t memory_forget '{"key":"nope"}'
h "bad key (expect ERR)"; t memory_save '{"key":"","content":"x"}'
h "chat_log + recent"
t chat_log '{"role":"user","content":"set up memory for the mcp"}'
t chat_log '{"role":"assistant","content":"built store.rs with fts5","session":"other"}'
t chat_log '{"role":"bogus","content":"x"}'
t chat_recent '{}' | head -30
t chat_recent '{"session":"main"}' | grep -c '"role"'
h "session_save overwrite"; t session_save '{"summary":"first"}'; t session_save '{"summary":"added memory + jobs to mcp"}'
h "tasks"
t task_add '{"title":"swap live server to v3","notes":"keep tunnel"}'
t task_add '{"title":"write README"}'
t task_update '{"id":1,"status":"doing"}'
t task_update '{"id":2,"status":"done"}'
t task_update '{"id":9,"status":"done"}'
t task_update '{"id":1,"status":"weird"}'
t task_list '{}' | grep -E '"(id|status)"'
h "context"; t context '{}'
h "exec"; t exec '{"command":"echo hi; echo err >&2; exit 3"}'
h "exec timeout"; t exec '{"command":"sleep 5","timeout_secs":1}'
h "job"; t job_start '{"command":"for i in 1 2 3; do echo tick $i; sleep 1; done","name":"ticker"}'
sleep 1; t job_list '{}'; sleep 3; t job_output '{"id":1,"tail_lines":2}'
t job_start '{"command":"sleep 60","name":"sleeper"}' >/dev/null; sleep 1; t job_kill '{"id":2}'; sleep 1; t job_list '{}'
h "edit_file"
t write_file '{"path":"e.txt","content":"a b a\n"}'
t edit_file '{"path":"e.txt","old":"a","new":"z"}'
t edit_file '{"path":"e.txt","old":"a","new":"z","replace_all":true}'
t read_file '{"path":"e.txt"}'
t edit_file '{"path":"e.txt","old":"nope","new":"x"}'
t read_file '{"path":"../../etc/hostname"}'
h "persistence across restart"
kill $SRV; sleep 1
./target/release/termux-rust-mcp > "$T/srv2.log" 2>&1 &
SRV=$!; sleep 2
t memory_get '{"key":"project/termux-mcp"}' | head -4
kill $SRV
echo; echo DONE
