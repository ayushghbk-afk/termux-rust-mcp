import re, sys

def patch(path, edits):
    s = open(path).read()
    for old, new in edits:
        n = s.count(old)
        if n != 1:
            print(f"FAIL ({n} matches) in {path}: {old[:70]!r}")
            sys.exit(1)
        s = s.replace(old, new)
    open(path, "w").write(s)
    print("patched", path)

# ---------------- store.rs ----------------
patch("src/store.rs", [(
"    pub fn session_save(&self, session: &str, summary: &str) -> R<Value> {",
'''    pub fn chat_search(&self, query: &str, limit: i64) -> R<Value> {
        let esc = query.replace('\\\\', "\\\\\\\\").replace('%', "\\\\%").replace('_', "\\\\_");
        let mut st = self
            .conn
            .prepare(
                "SELECT session,role,content,ts FROM turns
                 WHERE content LIKE '%' || ?1 || '%' ESCAPE '\\\\' ORDER BY id DESC LIMIT ?2",
            )
            .map_err(s)?;
        let rows = st.query_map(params![esc, limit.clamp(1, 50)], turn_row).map_err(s)?;
        let mut turns = rows.collect::<Result<Vec<_>, _>>().map_err(s)?;
        for t in turns.iter_mut() {
            let c = t["content"].as_str().unwrap_or("").to_string();
            t["content"] = Value::String(clip(c, 400));
        }
        Ok(json!({"count": turns.len(), "turns": turns}))
    }

    pub fn session_save(&self, session: &str, summary: &str) -> R<Value> {''')])

# ---------------- main.rs ----------------
NEW_TOOLS = r'''{"name":"read_file","description":"Read a text file (max 1 MiB). Use start_line/end_line to read only part; output is capped at max_chars (default 20000).",
         "inputSchema":{"type":"object","required":["path"],"properties":{"path":{"type":"string"},
            "start_line":{"type":"integer"},"end_line":{"type":"integer"},"numbered":{"type":"boolean"},"max_chars":{"type":"integer"}}}},
        {"name":"find_files","description":"Find files by name. pattern is a glob (* ?) or a plain substring; skips .git/target/node_modules.",
         "inputSchema":{"type":"object","properties":{"pattern":{"type":"string"},"path":{"type":"string","description":"default ."},
            "type":{"type":"string","enum":["file","dir","any"]},"max_results":{"type":"integer","description":"default 100"},
            "max_depth":{"type":"integer"},"ignore_case":{"type":"boolean","description":"default true"}}}},
        {"name":"grep","description":"Search file contents (fixed string by default; regex=true for extended regex). Returns path:line:text, capped.",
         "inputSchema":{"type":"object","required":["pattern"],"properties":{"pattern":{"type":"string"},"path":{"type":"string"},
            "glob":{"type":"string","description":"e.g. *.rs"},"regex":{"type":"boolean"},"ignore_case":{"type":"boolean"},
            "context":{"type":"integer","description":"lines of context, max 5"},"max_matches":{"type":"integer","description":"default 50"},
            "files_only":{"type":"boolean","description":"only list matching files"}}}},
        {"name":"tree","description":"Compact directory tree with file sizes.",
         "inputSchema":{"type":"object","properties":{"path":{"type":"string"},"depth":{"type":"integer","description":"default 2"},"max_entries":{"type":"integer","description":"default 200"}}}},
        {"name":"file_outline","description":"Structure of a code/markdown file (functions, types, headings) with line numbers, instead of reading it all.",
         "inputSchema":{"type":"object","required":["path"],"properties":{"path":{"type":"string"}}}},
        {"name":"read_many","description":"Read the first lines of several files in one call.",
         "inputSchema":{"type":"object","required":["paths"],"properties":{"paths":{"type":"array","items":{"type":"string"}},"max_lines":{"type":"integer","description":"default 80"}}}},
        {"name":"append_file","description":"Append text to a file (creates it if missing) without resending existing content.",
         "inputSchema":{"type":"object","required":["path","content"],"properties":{"path":{"type":"string"},"content":{"type":"string"}}}},
        {"name":"batch","description":"Run several tool calls in one round trip. Returns each result under a header.",
         "inputSchema":{"type":"object","required":["calls"],"properties":{"calls":{"type":"array","items":{"type":"object","required":["name"],"properties":{"name":{"type":"string"},"arguments":{"type":"object"}}}},"stop_on_error":{"type":"boolean"}}}},
        {"name":"chat_search","description":"Search cached chat turns by substring.",
         "inputSchema":{"type":"object","required":["query"],"properties":{"query":{"type":"string"},"limit":{"type":"integer"}}}},'''

OLD_READ_SCHEMA = '''{"name":"read_file","description":"Read a UTF-8 text file inside the workspace (maximum 1 MiB).",
         "inputSchema":{"type":"object","required":["path"],"properties":{"path":{"type":"string"}}}},'''

NEW_ARMS = r'''        "find_files" => {
            let rel = opt_str(&args, "path").unwrap_or(".");
            let dir = safe_existing_path(&state.workspace, rel).await?;
            if !dir.is_dir() {
                return Err((-32602, "Path is not a directory".into()));
            }
            let pattern = opt_str(&args, "pattern").unwrap_or("*").to_string();
            let kind = opt_str(&args, "type").unwrap_or("file").to_string();
            let max = args.get("max_results").and_then(Value::as_u64).unwrap_or(100).clamp(1, 1000) as usize;
            let depth = args.get("max_depth").and_then(Value::as_u64).unwrap_or(12).clamp(1, 40) as usize;
            let ic = args.get("ignore_case").and_then(Value::as_bool).unwrap_or(true);
            let root = state.workspace.clone();
            tokio::task::spawn_blocking(move || fs_tools::find_files(&root, &dir, &pattern, &kind, max, ic, depth))
                .await
                .map_err(internal)?
        }
        "tree" => {
            let rel = opt_str(&args, "path").unwrap_or(".");
            let dir = safe_existing_path(&state.workspace, rel).await?;
            if !dir.is_dir() {
                return Err((-32602, "Path is not a directory".into()));
            }
            let depth = args.get("depth").and_then(Value::as_u64).unwrap_or(2).clamp(1, 10) as usize;
            let max = args.get("max_entries").and_then(Value::as_u64).unwrap_or(200).clamp(1, 2000) as usize;
            let root = state.workspace.clone();
            tokio::task::spawn_blocking(move || fs_tools::tree(&root, &dir, depth, max))
                .await
                .map_err(internal)?
        }
        "grep" => {
            let rel = opt_str(&args, "path").unwrap_or(".");
            let dir = safe_existing_path(&state.workspace, rel).await?;
            if dir.is_file() {
                // search a single file: run grep from its parent, restricted by --include of its name
                let parent = dir.parent().map(Path::to_path_buf).unwrap_or_else(|| state.workspace.clone());
                let mut a = args.clone();
                a["glob"] = json!(dir.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default());
                fs_tools::grep(&parent, &a).await?
            } else {
                fs_tools::grep(&dir, &args).await?
            }
        }
        "file_outline" => {
            let rel = required_string(&args, "path")?;
            let path = safe_existing_path(&state.workspace, rel).await?;
            let meta = fs::metadata(&path).await.map_err(internal)?;
            if !meta.is_file() || meta.len() > 1_048_576 {
                return Err((-32602, "Only files up to 1 MiB".into()));
            }
            let text = fs::read_to_string(&path)
                .await
                .map_err(|_| (-32000, "File is not valid UTF-8 or cannot be read".to_string()))?;
            fs_tools::outline(&path, &text)
        }
        "read_many" => {
            let paths = args
                .get("paths")
                .and_then(Value::as_array)
                .ok_or_else(|| (-32602_i64, "Missing array argument: paths".to_string()))?;
            if paths.len() > 30 {
                return Err((-32602, "At most 30 paths".into()));
            }
            let n = args.get("max_lines").and_then(Value::as_u64).unwrap_or(80).clamp(1, 1000) as usize;
            let mut out = String::new();
            for p in paths {
                let rel = p.as_str().unwrap_or("");
                out.push_str(&format!("=== {rel} ===\n"));
                match safe_existing_path(&state.workspace, rel).await {
                    Err((_, m)) => out.push_str(&format!("ERROR: {m}\n")),
                    Ok(path) => match fs::metadata(&path).await {
                        Ok(m) if m.is_file() && m.len() <= 1_048_576 => match fs::read_to_string(&path).await {
                            Ok(t) => {
                                out.push_str(&fs_tools::head(&t, n));
                                out.push('\n');
                            }
                            Err(_) => out.push_str("ERROR: not valid UTF-8\n"),
                        },
                        _ => out.push_str("ERROR: not a readable file under 1 MiB\n"),
                    },
                }
            }
            cap(out)
        }
        "append_file" => {
            use tokio::io::AsyncWriteExt;
            let rel = required_string(&args, "path")?;
            let content = required_string(&args, "content")?;
            if content.len() > 1_048_576 {
                return Err((-32602, "Content exceeds 1 MiB".into()));
            }
            let path = safe_new_file_path(&state.workspace, rel).await?;
            let mut f = fs::OpenOptions::new().create(true).append(true).open(&path).await.map_err(internal)?;
            f.write_all(content.as_bytes()).await.map_err(internal)?;
            format!("Appended {} bytes.", content.len())
        }
        "batch" => {
            let calls = args
                .get("calls")
                .and_then(Value::as_array)
                .ok_or_else(|| (-32602_i64, "Missing array argument: calls".to_string()))?;
            if calls.len() > 20 {
                return Err((-32602, "At most 20 calls per batch".into()));
            }
            let stop = args.get("stop_on_error").and_then(Value::as_bool).unwrap_or(false);
            let mut out = String::new();
            for (i, c) in calls.iter().enumerate() {
                let n = c.get("name").and_then(Value::as_str).unwrap_or("");
                if n.is_empty() || n == "batch" {
                    out.push_str(&format!("### {} {n}\nERROR: invalid tool name\n", i + 1));
                    continue;
                }
                let p = json!({"name": n, "arguments": c.get("arguments").cloned().unwrap_or_else(|| json!({}))});
                match Box::pin(call_tool(state, &p)).await {
                    Ok(v) => out.push_str(&format!("### {} {n}\n{}\n", i + 1, v["content"][0]["text"].as_str().unwrap_or(""))),
                    Err((_, m)) => {
                        out.push_str(&format!("### {} {n}\nERROR: {m}\n", i + 1));
                        if stop {
                            break;
                        }
                    }
                }
            }
            cap(out)
        }
        "chat_search" => {
            let query = required_string(&args, "query")?;
            let limit = opt_i64(&args, "limit").unwrap_or(10);
            pretty(&with_store(state, |st| st.chat_search(query, limit))?)
        }
'''

patch("src/main.rs", [
    ("mod store;\n", "mod fs_tools;\nmod store;\n"),
    (OLD_READ_SCHEMA, NEW_TOOLS),
    ('"timeout_secs":{"type":"integer","description":"Timeout in seconds, default 60, max 600"}}}},',
     '"timeout_secs":{"type":"integer","description":"Timeout in seconds, default 60, max 600"},\n'
     '            "head_lines":{"type":"integer","description":"keep only first N lines of output"},"tail_lines":{"type":"integer","description":"keep only last N lines of output"}}}},'),
    ('        "run_diagnostic" => run_diagnostic(state, &args).await?,\n',
     NEW_ARMS + '        "run_diagnostic" => run_diagnostic(state, &args).await?,\n'),
    ('''            fs::read_to_string(path)
                .await
                .map_err(|_| (-32000, "File is not valid UTF-8 or cannot be read".to_string()))?
        }
        "write_file" => {''',
     '''            let text = fs::read_to_string(path)
                .await
                .map_err(|_| (-32000, "File is not valid UTF-8 or cannot be read".to_string()))?;
            fs_tools::read_range(&text, &args)
        }
        "write_file" => {'''),
    ('    Ok(format_output(&result))\n}\n\n// ---------- background jobs',
     '    let head = args.get("head_lines").and_then(Value::as_u64).map(|v| v as usize);\n'
     '    let tail = args.get("tail_lines").and_then(Value::as_u64).map(|v| v as usize);\n'
     '    Ok(fs_tools::shape(format_output(&result), head, tail))\n}\n\n// ---------- background jobs'),
    ('    cap(text)\n}\n\nfn require_shell', '    cap(fs_tools::clean(&text))\n}\n\nfn require_shell'),
    ('    let text = String::from_utf8_lossy(&bytes);\n    let lines: Vec<&str> = text.lines().collect();',
     '    let text = fs_tools::clean(&String::from_utf8_lossy(&bytes));\n    let lines: Vec<&str> = text.lines().collect();'),
])
